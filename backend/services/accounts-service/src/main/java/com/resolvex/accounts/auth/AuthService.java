package com.resolvex.accounts.auth;

import com.resolvex.accounts.api.Dtos.MeResponse;
import com.resolvex.accounts.api.Dtos.SignupRequest;
import com.resolvex.accounts.api.Dtos.TokenResponse;
import com.resolvex.accounts.config.AccountsProperties;
import com.resolvex.accounts.org.OrganizationMapper;
import com.resolvex.accounts.org.OrganizationProvisioner;
import com.resolvex.accounts.store.MembershipStore;
import com.resolvex.accounts.store.MembershipStore.Membership;
import com.resolvex.accounts.store.OrganizationStore;
import com.resolvex.accounts.store.OrganizationStore.Organization;
import com.resolvex.accounts.store.RefreshTokenStore;
import com.resolvex.accounts.store.RefreshTokenStore.RefreshToken;
import com.resolvex.accounts.store.RoleStore;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.UserStore;
import com.resolvex.accounts.store.UserStore.User;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import java.text.Normalizer;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    /** Result of a successful authentication: the JSON body plus the refresh token for the cookie. */
    public record AuthResult(TokenResponse body, String refreshToken) {
    }

    private final UserStore users;
    private final OrganizationStore organizations;
    private final MembershipStore memberships;
    private final RoleStore roles;
    private final RefreshTokenStore refreshTokens;
    private final OrganizationProvisioner provisioner;
    private final TokenService tokens;
    private final PasswordEncoder passwordEncoder;
    private final EventPublisher events;
    private final AccountsProperties props;
    private final String dummyHash;

    public AuthService(UserStore users, OrganizationStore organizations, MembershipStore memberships, RoleStore roles,
                       RefreshTokenStore refreshTokens, OrganizationProvisioner provisioner, TokenService tokens,
                       PasswordEncoder passwordEncoder, EventPublisher events, AccountsProperties props) {
        this.users = users;
        this.organizations = organizations;
        this.memberships = memberships;
        this.roles = roles;
        this.refreshTokens = refreshTokens;
        this.provisioner = provisioner;
        this.tokens = tokens;
        this.passwordEncoder = passwordEncoder;
        this.events = events;
        this.props = props;
        this.dummyHash = passwordEncoder.encode("timing-equaliser-" + UUID.randomUUID());
    }

    @Transactional
    public AuthResult signup(SignupRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        if (users.findByEmail(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "email_taken", "An account with this email already exists.",
                    java.util.List.of(new ApiException.FieldError("email", "An account with this email already exists.")));
        }
        User user = new User(UUID.randomUUID(), req.fullName().trim(), email, passwordEncoder.encode(req.password()),
                null, false, "active");
        users.insert(user);

        Organization org = new Organization(UUID.randomUUID(), req.organizationName().trim(),
                uniqueSlug(req.organizationName()), blankToNull(req.industry()), "trial", "trialing",
                Instant.now().plus(props.trialDays(), ChronoUnit.DAYS), Instant.now());
        organizations.insert(org);
        Role owner = provisioner.provision(org.id());
        memberships.insert(new Membership(UUID.randomUUID(), org.id(), user.id(), owner.id(), null, "active",
                "online", Instant.now(), Instant.now()));

        events.publish(Topics.ORGANIZATIONS, EventTypes.ORG_CREATED, org.id(), org.id(), Map.of(
                "org_id", org.id(), "name", org.name(), "slug", org.slug(),
                "industry", org.industry() == null ? "" : org.industry(), "owner_user_id", user.id()));
        events.audit(new AuditEvent(org.id(), user.id(), user.fullName(), user.email(), "organization.created",
                "organization", org.id().toString(), Map.of("name", org.name())));
        return issue(user, org, owner, null);
    }

    @Transactional
    public AuthResult login(String rawEmail, String password) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        User user = users.findByEmail(email).orElse(null);
        if (user == null) {
            passwordEncoder.matches(password, dummyHash);
            throw invalidCredentials();
        }
        if (!passwordEncoder.matches(password, user.passwordHash())) {
            throw invalidCredentials();
        }
        if (!"active".equals(user.status())) {
            throw ApiException.forbidden("This account is disabled.");
        }
        Membership membership = memberships.mostRecentActive(user.id())
                .orElseThrow(() -> ApiException.forbidden("You are not a member of any active workspace."));
        users.touchLogin(user.id());
        return issueFor(user, membership, null);
    }

    /** Rotates the refresh token. Presenting an already-rotated token revokes the whole family (theft signal). */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResult refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        RefreshToken stored = refreshTokens.findForUpdate(Tokens.sha256(refreshToken))
                .orElseThrow(() -> ApiException.unauthorized("Session expired. Please sign in again."));
        if (stored.revokedAt() != null) {
            refreshTokens.revokeFamily(stored.familyId());
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        if (stored.expiresAt().isBefore(Instant.now())) {
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        refreshTokens.revoke(stored.id());
        User user = users.find(stored.userId())
                .filter(u -> "active".equals(u.status()))
                .orElseThrow(() -> ApiException.unauthorized("Session expired. Please sign in again."));
        Membership membership = memberships.findForUser(stored.orgId(), user.id())
                .filter(m -> "active".equals(m.status()))
                .or(() -> memberships.mostRecentActive(user.id()))
                .orElseThrow(() -> ApiException.forbidden("You are not a member of any active workspace."));
        return issueFor(user, membership, stored.familyId());
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            refreshTokens.revokeByHash(Tokens.sha256(refreshToken));
        }
    }

    @Transactional
    public AuthResult switchOrganization(CurrentUser current, UUID orgId, String refreshToken) {
        User user = users.find(current.userId()).orElseThrow(() -> ApiException.unauthorized("Unknown user."));
        Membership membership = memberships.findForUser(orgId, user.id())
                .filter(m -> "active".equals(m.status()))
                .orElseThrow(() -> ApiException.forbidden("You are not a member of that workspace."));
        logout(refreshToken);
        return issueFor(user, membership, null);
    }

    @Transactional(readOnly = true)
    public MeResponse me(CurrentUser current) {
        User user = users.find(current.userId()).orElseThrow(() -> ApiException.unauthorized("Unknown user."));
        Organization org = organizations.find(current.orgId()).orElseThrow(() -> ApiException.notFound("Organization"));
        Membership membership = memberships.findForUser(org.id(), user.id())
                .orElseThrow(() -> ApiException.forbidden("You are no longer a member of this workspace."));
        Role role = roles.find(org.id(), membership.roleId()).orElseThrow(() -> ApiException.notFound("Role"));
        return new MeResponse(OrganizationMapper.toDto(user), OrganizationMapper.toDto(org),
                OrganizationMapper.toSummary(role), role.permissions(), memberships.workspaces(user.id()));
    }

    private AuthResult issueFor(User user, Membership membership, UUID familyId) {
        Organization org = organizations.find(membership.orgId())
                .orElseThrow(() -> ApiException.notFound("Organization"));
        Role role = roles.find(org.id(), membership.roleId()).orElseThrow(() -> ApiException.notFound("Role"));
        memberships.touch(org.id(), user.id());
        return issue(user, org, role, familyId);
    }

    private AuthResult issue(User user, Organization org, Role role, UUID familyId) {
        String access = tokens.accessToken(user, org.id(), role);
        String refresh = tokens.newRefreshToken(user.id(), org.id(), familyId);
        TokenResponse body = new TokenResponse(access, "bearer", tokens.accessTokenTtlSeconds(),
                OrganizationMapper.toDto(user), OrganizationMapper.toDto(org), OrganizationMapper.toSummary(role),
                role.permissions(), user.emailVerified(), null);
        return new AuthResult(body, refresh);
    }

    private String uniqueSlug(String name) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFKD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (base.isBlank()) {
            base = "workspace";
        }
        if (base.length() > 40) {
            base = base.substring(0, 40);
        }
        String slug = base;
        while (organizations.slugExists(slug)) {
            slug = base + "-" + Tokens.random(3).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "x");
        }
        return slug;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "invalid_credentials", "Invalid email or password.");
    }
}
