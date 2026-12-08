package com.resolvex.accounts.org;

import com.resolvex.accounts.api.Dtos.OrganizationDto;
import com.resolvex.accounts.api.Dtos.PlanInfo;
import com.resolvex.accounts.api.Dtos.SettingsEnvelope;
import com.resolvex.accounts.api.Dtos.SettingsSection;
import com.resolvex.accounts.api.Dtos.UpdateOrganizationRequest;
import com.resolvex.accounts.store.MembershipStore;
import com.resolvex.accounts.store.OrganizationStore;
import com.resolvex.accounts.store.OrganizationStore.Organization;
import com.resolvex.accounts.store.SettingsStore;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.ApiException;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class OrganizationController {

    private static final Pattern SECTION = Pattern.compile("[a-z][a-z0-9_]{0,39}");
    private static final int MAX_SETTINGS_BYTES = 32 * 1024;

    private final OrganizationStore organizations;
    private final MembershipStore memberships;
    private final SettingsStore settings;
    private final EventPublisher events;

    public OrganizationController(OrganizationStore organizations, MembershipStore memberships,
                                  SettingsStore settings, EventPublisher events) {
        this.organizations = organizations;
        this.memberships = memberships;
        this.settings = settings;
        this.events = events;
    }

    @GetMapping("/v1/organization")
    public OrganizationDto get() {
        return OrganizationMapper.toDto(load(CurrentUser.get()));
    }

    @PatchMapping("/v1/organization")
    @PreAuthorize("@perm.has('settings:manage')")
    @Transactional
    public OrganizationDto update(@Valid @RequestBody UpdateOrganizationRequest request) {
        CurrentUser user = CurrentUser.get();
        String name = request.name() == null ? null : request.name().trim();
        if (name != null && name.isEmpty()) {
            throw ApiException.validation("name", "Name cannot be empty.");
        }
        organizations.update(user.orgId(), name, request.industry());
        Organization org = load(user);
        events.publish(Topics.ORGANIZATIONS, EventTypes.ORG_UPDATED, org.id(), org.id(),
                Map.of("org_id", org.id(), "name", org.name()));
        Map<String, Object> details = new LinkedHashMap<>();
        if (name != null) {
            details.put("name", name);
        }
        if (request.industry() != null) {
            details.put("industry", request.industry());
        }
        events.audit(AuditEvent.by(user, "organization.updated", "organization", org.id(), details));
        return OrganizationMapper.toDto(org);
    }

    @GetMapping("/v1/organization/plan")
    public PlanInfo plan() {
        CurrentUser user = CurrentUser.get();
        Organization org = load(user);
        Plans.Plan plan = Plans.of(org.plan());
        return new PlanInfo(org.plan(), org.planStatus(), org.trialEndsAt(), memberships.countActive(org.id()),
                plan.seatsLimit(), plan.features());
    }

    @GetMapping("/v1/settings")
    public SettingsEnvelope allSettings() {
        return new SettingsEnvelope(settings.all(CurrentUser.get().orgId()));
    }

    @GetMapping("/v1/settings/{section}")
    public SettingsSection section(@PathVariable String section) {
        validateSection(section);
        return new SettingsSection(section, settings.section(CurrentUser.get().orgId(), section));
    }

    @PatchMapping("/v1/settings/{section}")
    @PreAuthorize("@perm.has('settings:manage')")
    @Transactional
    public SettingsSection updateSection(@PathVariable String section, @RequestBody Map<String, Object> values) {
        validateSection(section);
        if (com.resolvex.common.json.Json.write(values).length() > MAX_SETTINGS_BYTES) {
            throw ApiException.badRequest("payload_too_large", "Settings section is too large.");
        }
        CurrentUser user = CurrentUser.get();
        Map<String, Object> merged = settings.merge(user.orgId(), section, values);
        events.audit(AuditEvent.by(user, "settings.updated", "settings", section, values));
        return new SettingsSection(section, merged);
    }

    private Organization load(CurrentUser user) {
        return organizations.find(user.orgId()).orElseThrow(() -> ApiException.notFound("Organization"));
    }

    private static void validateSection(String section) {
        if (!SECTION.matcher(section).matches()) {
            throw ApiException.badRequest("invalid_section", "Unknown settings section.");
        }
    }
}
