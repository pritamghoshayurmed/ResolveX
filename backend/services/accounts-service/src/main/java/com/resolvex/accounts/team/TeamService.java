package com.resolvex.accounts.team;

import com.resolvex.accounts.api.Dtos.AcceptInvitationResult;
import com.resolvex.accounts.api.Dtos.CreateDepartmentRequest;
import com.resolvex.accounts.api.Dtos.CreateInvitationRequest;
import com.resolvex.accounts.api.Dtos.CreateRoleRequest;
import com.resolvex.accounts.api.Dtos.DepartmentDto;
import com.resolvex.accounts.api.Dtos.DistributionItem;
import com.resolvex.accounts.api.Dtos.InvitationDto;
import com.resolvex.accounts.api.Dtos.MemberDto;
import com.resolvex.accounts.api.Dtos.MemberList;
import com.resolvex.accounts.api.Dtos.RoleDto;
import com.resolvex.accounts.api.Dtos.TeamOverview;
import com.resolvex.accounts.config.AccountsProperties;
import com.resolvex.accounts.org.OrganizationMapper;
import com.resolvex.accounts.store.DepartmentStore;
import com.resolvex.accounts.store.InvitationStore;
import com.resolvex.accounts.store.InvitationStore.Invitation;
import com.resolvex.accounts.store.MembershipStore;
import com.resolvex.accounts.store.MembershipStore.MemberFilter;
import com.resolvex.accounts.store.MembershipStore.Membership;
import com.resolvex.accounts.store.OrganizationStore;
import com.resolvex.accounts.store.RoleStore;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.SettingsStore;
import com.resolvex.accounts.store.UserStore;
import com.resolvex.accounts.store.UserStore.User;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Permissions;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import com.resolvex.common.web.Paging;
import com.resolvex.common.web.Paging.PageMeta;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Team management with rank-based guard rails: you can only manage members and assign roles ranked
 * strictly below your own (owners can manage everyone), and an organization never loses its last owner.
 */
@Service
public class TeamService {

    private static final Set<String> MEMBER_STATUSES = Set.of("active", "suspended");
    private static final Set<String> PRESENCES = Set.of("online", "away", "offline");
    private static final int APPROVER_RANK = 80;

    private final MembershipStore memberships;
    private final RoleStore roles;
    private final DepartmentStore departments;
    private final InvitationStore invitations;
    private final UserStore users;
    private final OrganizationStore organizations;
    private final SettingsStore settings;
    private final EventPublisher events;
    private final AccountsProperties props;

    public TeamService(MembershipStore memberships, RoleStore roles, DepartmentStore departments,
                       InvitationStore invitations, UserStore users, OrganizationStore organizations,
                       SettingsStore settings, EventPublisher events, AccountsProperties props) {
        this.memberships = memberships;
        this.roles = roles;
        this.departments = departments;
        this.invitations = invitations;
        this.users = users;
        this.organizations = organizations;
        this.settings = settings;
        this.events = events;
        this.props = props;
    }

    // ------------------------------------------------------------------ members

    @Transactional(readOnly = true)
    public MemberList listMembers(CurrentUser user, MemberFilter filter, Integer page, Integer perPage) {
        int p = Paging.page(page);
        int size = Paging.perPage(perPage, 20);
        long total = memberships.countMembers(user.orgId(), filter);
        List<MemberDto> items = memberships.listMembers(user.orgId(), filter, size, Paging.offset(p, size));
        return new MemberList(items, PageMeta.of(p, size, total));
    }

    @Transactional
    public MemberDto updateMember(CurrentUser user, UUID membershipId, Map<String, Object> body) {
        Membership target = memberships.find(user.orgId(), membershipId)
                .orElseThrow(() -> ApiException.notFound("Member"));
        Role targetRole = roles.find(user.orgId(), target.roleId()).orElseThrow(() -> ApiException.notFound("Role"));
        boolean self = target.userId().equals(user.userId());

        UUID roleId = uuidField(body, "role_id");
        boolean setDepartment = body.containsKey("department_id");
        UUID departmentId = setDepartment ? uuidField(body, "department_id") : null;
        String status = stringField(body, "status");
        String presence = stringField(body, "presence");

        boolean onlyPresence = roleId == null && !setDepartment && status == null;
        if (!(self && onlyPresence)) {
            Role actor = actorRole(user);
            if (!user.can(Permissions.TEAM_MANAGE)) {
                throw ApiException.forbidden("You do not have permission to manage team members.");
            }
            if (self && (roleId != null || status != null)) {
                throw ApiException.forbidden("You cannot change your own role or status.");
            }
            if (!self && !outranks(actor, targetRole.rank())) {
                throw ApiException.forbidden("You can only manage members with a lower role than yours.");
            }
            if (roleId != null && !roleId.equals(target.roleId())) {
                Role newRole = roles.find(user.orgId(), roleId)
                        .orElseThrow(() -> ApiException.validation("role_id", "Unknown role."));
                if (!actor.isOwner() && newRole.rank() >= actor.rank()) {
                    throw ApiException.forbidden("You cannot assign a role equal to or above your own.");
                }
                if (targetRole.isOwner() && !newRole.isOwner() && memberships.countOwners(user.orgId()) <= 1) {
                    throw ApiException.conflict("last_owner", "The organization must keep at least one owner.");
                }
            }
        }
        if (setDepartment && departmentId != null && !departments.exists(user.orgId(), departmentId)) {
            throw ApiException.validation("department_id", "Unknown department.");
        }
        if (status != null && !MEMBER_STATUSES.contains(status)) {
            throw ApiException.validation("status", "Status must be one of " + MEMBER_STATUSES + ".");
        }
        if (presence != null && !PRESENCES.contains(presence)) {
            throw ApiException.validation("presence", "Presence must be one of " + PRESENCES + ".");
        }
        if ("suspended".equals(status) && targetRole.isOwner() && memberships.countOwners(user.orgId()) <= 1) {
            throw ApiException.conflict("last_owner", "The organization must keep at least one owner.");
        }

        memberships.update(user.orgId(), membershipId, roleId, departmentId, setDepartment, status, presence);
        if (!onlyPresence) {
            events.audit(AuditEvent.by(user, "member.updated", "membership", membershipId, body));
        }
        return memberships.member(user.orgId(), membershipId).orElseThrow();
    }

    @Transactional
    public void removeMember(CurrentUser user, UUID membershipId) {
        Membership target = memberships.find(user.orgId(), membershipId)
                .orElseThrow(() -> ApiException.notFound("Member"));
        if (target.userId().equals(user.userId())) {
            throw ApiException.forbidden("You cannot remove yourself from the workspace.");
        }
        Role targetRole = roles.find(user.orgId(), target.roleId()).orElseThrow();
        if (!outranks(actorRole(user), targetRole.rank())) {
            throw ApiException.forbidden("You can only remove members with a lower role than yours.");
        }
        if (targetRole.isOwner() && memberships.countOwners(user.orgId()) <= 1) {
            throw ApiException.conflict("last_owner", "The organization must keep at least one owner.");
        }
        memberships.delete(user.orgId(), membershipId);
        events.publish(Topics.ORGANIZATIONS, EventTypes.MEMBER_REMOVED, user.orgId(), target.userId(),
                Map.of("org_id", user.orgId(), "user_id", target.userId(), "membership_id", membershipId));
        events.audit(AuditEvent.by(user, "member.removed", "membership", membershipId,
                Map.of("user_id", target.userId())));
    }

    @Transactional(readOnly = true)
    public TeamOverview overview(CurrentUser user) {
        UUID orgId = user.orgId();
        List<MemberDto> all = memberships.listMembers(orgId, new MemberFilter(null, null, null, null, "active"),
                10_000, 0);
        long online = all.stream().filter(m -> "online".equals(m.presence())).count();
        long away = all.stream().filter(m -> "away".equals(m.presence())).count();
        long offline = all.size() - online - away;
        List<DepartmentDto> depts = departments.list(orgId);

        Map<String, Long> kpis = new LinkedHashMap<>();
        kpis.put("total_members", (long) all.size());
        kpis.put("online_now", online);
        kpis.put("pending_invites", invitations.countOpen(orgId));
        kpis.put("departments", (long) depts.size());

        List<DistributionItem> byRole = roles.listWithCounts(orgId).stream()
                .map(r -> new DistributionItem(r.role().key(), r.role().name(), r.memberCount(), null))
                .toList();
        List<DistributionItem> byDept = depts.stream()
                .map(d -> new DistributionItem(d.id().toString(), d.name(), d.memberCount(), null))
                .toList();
        List<DistributionItem> byPresence = List.of(
                new DistributionItem("online", "Online", online, "#22c55e"),
                new DistributionItem("away", "Away", away, "#f59e0b"),
                new DistributionItem("offline", "Offline", offline, "#94a3b8"));
        return new TeamOverview(kpis, byRole, byDept, byPresence);
    }

    // ------------------------------------------------------------------ roles

    @Transactional(readOnly = true)
    public List<RoleDto> listRoles(CurrentUser user) {
        return roles.listWithCounts(user.orgId()).stream()
                .map(r -> new RoleDto(r.role().id(), r.role().key(), r.role().name(), r.role().description(),
                        r.role().rank(), r.role().isSystem(), r.role().isOwner(), r.role().permissions(),
                        r.memberCount()))
                .toList();
    }

    @Transactional
    public RoleDto createRole(CurrentUser user, CreateRoleRequest request) {
        Role actor = actorRole(user);
        List<String> perms = request.permissions().stream().distinct().toList();
        for (String perm : perms) {
            if (!Permissions.isKnown(perm) || Permissions.ALL.equals(perm)) {
                throw ApiException.validation("permissions", "Unknown permission: " + perm);
            }
            if (!actor.isOwner() && !Permissions.grants(actor.permissions(), perm)) {
                throw ApiException.forbidden("You cannot grant a permission you do not have: " + perm);
            }
        }
        int rank = request.rank() == null ? 50 : request.rank();
        int ceiling = actor.isOwner() ? 99 : actor.rank() - 1;
        if (rank < 1 || rank > ceiling) {
            throw ApiException.validation("rank", "Rank must be between 1 and " + ceiling + ".");
        }
        String key = slug(request.name());
        if (key.isBlank()) {
            throw ApiException.validation("name", "Name must contain letters or numbers.");
        }
        if (roles.keyExists(user.orgId(), key)) {
            throw ApiException.conflict("role_exists", "A role with this name already exists.");
        }
        Role role = new Role(UUID.randomUUID(), user.orgId(), key, request.name().trim(),
                request.description() == null ? "" : request.description().trim(), rank, false, false, perms);
        roles.insert(role);
        events.audit(AuditEvent.by(user, "role.created", "role", role.id(),
                Map.of("name", role.name(), "permissions", perms)));
        return new RoleDto(role.id(), role.key(), role.name(), role.description(), role.rank(), false, false, perms, 0);
    }

    @Transactional
    public void deleteRole(CurrentUser user, UUID roleId) {
        Role role = roles.find(user.orgId(), roleId).orElseThrow(() -> ApiException.notFound("Role"));
        if (role.isSystem() || role.isOwner()) {
            throw ApiException.conflict("system_role", "System roles cannot be deleted.");
        }
        if (!outranks(actorRole(user), role.rank())) {
            throw ApiException.forbidden("You can only delete roles below your own.");
        }
        if (roles.memberCount(roleId) > 0 || roles.pendingInvitationCount(roleId) > 0) {
            throw ApiException.conflict("role_in_use", "Reassign members and invitations before deleting this role.");
        }
        roles.delete(user.orgId(), roleId);
        events.audit(AuditEvent.by(user, "role.deleted", "role", roleId, Map.of("name", role.name())));
    }

    // ------------------------------------------------------------------ departments

    @Transactional(readOnly = true)
    public List<DepartmentDto> listDepartments(CurrentUser user) {
        return departments.list(user.orgId());
    }

    @Transactional
    public DepartmentDto createDepartment(CurrentUser user, CreateDepartmentRequest request) {
        String name = request.name().trim();
        if (departments.nameExists(user.orgId(), name)) {
            throw ApiException.conflict("department_exists", "A department with this name already exists.");
        }
        UUID id = UUID.randomUUID();
        departments.insert(id, user.orgId(), name, request.description());
        events.audit(AuditEvent.by(user, "department.created", "department", id, Map.of("name", name)));
        return departments.find(user.orgId(), id).orElseThrow();
    }

    @Transactional
    public void deleteDepartment(CurrentUser user, UUID departmentId) {
        if (departments.delete(user.orgId(), departmentId) == 0) {
            throw ApiException.notFound("Department");
        }
        events.audit(AuditEvent.by(user, "department.deleted", "department", departmentId, Map.of()));
    }

    // ------------------------------------------------------------------ invitations

    @Transactional(readOnly = true)
    public List<InvitationDto> listInvitations(CurrentUser user) {
        return invitations.listOpen(user.orgId());
    }

    @Transactional
    public InvitationDto invite(CurrentUser user, CreateInvitationRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        Role actor = actorRole(user);
        Role role = roles.find(user.orgId(), request.roleId())
                .orElseThrow(() -> ApiException.validation("role_id", "Unknown role."));
        if (!actor.isOwner() && role.rank() >= actor.rank()) {
            throw ApiException.forbidden("You cannot invite someone with a role equal to or above your own.");
        }
        if (request.departmentId() != null && !departments.exists(user.orgId(), request.departmentId())) {
            throw ApiException.validation("department_id", "Unknown department.");
        }
        users.findByEmail(email).flatMap(u -> memberships.findForUser(user.orgId(), u.id())).ifPresent(m -> {
            throw ApiException.conflict("already_member", "This person is already a member of the workspace.");
        });
        if (invitations.openInvitationExists(user.orgId(), email)) {
            throw ApiException.conflict("already_invited", "An invitation for this email is already pending.");
        }
        Object approval = settings.section(user.orgId(), "team").get("require_admin_approval");
        boolean needsApproval = Boolean.TRUE.equals(approval) && actor.rank() < APPROVER_RANK && !actor.isOwner();
        String token = Tokens.random(32);
        UUID id = UUID.randomUUID();
        invitations.insert(id, user.orgId(), email, role.id(), request.departmentId(), Tokens.sha256(token),
                needsApproval ? "pending_approval" : "pending", user.userId(), user.name(),
                Instant.now().plus(props.invitationTtl()));
        events.audit(AuditEvent.by(user, "member.invited", "invitation", id,
                Map.of("email", email, "role", role.name())));
        String inviteUrl = props.appBaseUrl().replaceAll("/+$", "") + "/invite/" + token;
        return invitations.dto(user.orgId(), id, inviteUrl).orElseThrow();
    }

    @Transactional
    public InvitationDto approveInvitation(CurrentUser user, UUID invitationId) {
        Role actor = actorRole(user);
        if (!actor.isOwner() && actor.rank() < APPROVER_RANK) {
            throw ApiException.forbidden("Only admins can approve invitations.");
        }
        Invitation invitation = invitations.find(user.orgId(), invitationId)
                .orElseThrow(() -> ApiException.notFound("Invitation"));
        if (!"pending_approval".equals(invitation.status())) {
            throw ApiException.conflict("invalid_state", "This invitation does not need approval.");
        }
        invitations.setStatus(invitationId, "pending");
        events.audit(AuditEvent.by(user, "invitation.approved", "invitation", invitationId,
                Map.of("email", invitation.email())));
        return invitations.dto(user.orgId(), invitationId, null).orElseThrow();
    }

    @Transactional
    public void revokeInvitation(CurrentUser user, UUID invitationId) {
        Invitation invitation = invitations.find(user.orgId(), invitationId)
                .orElseThrow(() -> ApiException.notFound("Invitation"));
        invitations.setStatus(invitationId, "revoked");
        events.audit(AuditEvent.by(user, "invitation.revoked", "invitation", invitationId,
                Map.of("email", invitation.email())));
    }

    @Transactional
    public AcceptInvitationResult acceptInvitation(CurrentUser user, String token) {
        Invitation invitation = invitations.findByTokenHash(Tokens.sha256(token.trim()))
                .orElseThrow(() -> ApiException.notFound("Invitation"));
        if (!"pending".equals(invitation.status())) {
            throw ApiException.conflict("invalid_state", "pending_approval".equals(invitation.status())
                    ? "This invitation is waiting for admin approval."
                    : "This invitation is no longer valid.");
        }
        if (invitation.expiresAt().isBefore(Instant.now())) {
            throw ApiException.conflict("expired", "This invitation has expired.");
        }
        User account = users.find(user.userId()).orElseThrow(() -> ApiException.unauthorized("Unknown user."));
        if (!account.email().equalsIgnoreCase(invitation.email())) {
            throw ApiException.forbidden("This invitation was sent to a different email address.");
        }
        if (memberships.findForUser(invitation.orgId(), account.id()).isPresent()) {
            throw ApiException.conflict("already_member", "You are already a member of this workspace.");
        }
        UUID membershipId = UUID.randomUUID();
        memberships.insert(new Membership(membershipId, invitation.orgId(), account.id(), invitation.roleId(),
                invitation.departmentId(), "active", "offline", null, Instant.now()));
        invitations.setStatus(invitation.id(), "accepted");
        Role role = roles.find(invitation.orgId(), invitation.roleId()).orElseThrow();
        var org = organizations.find(invitation.orgId()).orElseThrow();
        events.publish(Topics.ORGANIZATIONS, EventTypes.MEMBER_JOINED, org.id(), account.id(),
                Map.of("org_id", org.id(), "user_id", account.id(), "membership_id", membershipId,
                        "role_key", role.key(), "full_name", account.fullName()));
        events.audit(new AuditEvent(org.id(), account.id(), account.fullName(), account.email(), "member.joined",
                "membership", membershipId.toString(), Map.of("role", role.name())));
        return new AcceptInvitationResult("You have joined " + org.name() + ".", OrganizationMapper.toDto(org),
                OrganizationMapper.toSummary(role));
    }

    // ------------------------------------------------------------------ helpers

    private Role actorRole(CurrentUser user) {
        Membership membership = memberships.findForUser(user.orgId(), user.userId())
                .filter(m -> "active".equals(m.status()))
                .orElseThrow(() -> ApiException.forbidden("You are no longer an active member of this workspace."));
        return roles.find(user.orgId(), membership.roleId()).orElseThrow();
    }

    private static boolean outranks(Role actor, int targetRank) {
        return actor.isOwner() || actor.rank() > targetRank;
    }

    private static UUID uuidField(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null || value.toString().isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(value.toString());
        } catch (IllegalArgumentException e) {
            throw ApiException.validation(field, "Must be a valid id.");
        }
    }

    private static String stringField(Map<String, Object> body, String field) {
        Object value = body.get(field);
        return value == null ? null : value.toString();
    }

    private static String slug(String name) {
        return name.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_").replaceAll("(^_|_$)", "");
    }
}
