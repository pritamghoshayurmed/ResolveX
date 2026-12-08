package com.resolvex.accounts.org;

import com.resolvex.accounts.store.DepartmentStore;
import com.resolvex.accounts.store.RoleStore;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.SettingsStore;
import com.resolvex.common.security.Permissions;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Seeds the roles, a default department and default settings for a newly created organization. */
@Component
public class OrganizationProvisioner {

    public static final String OWNER = "owner";
    public static final String ADMIN = "admin";
    public static final String SUPERVISOR = "supervisor";
    public static final String AGENT = "agent";

    private final RoleStore roles;
    private final DepartmentStore departments;
    private final SettingsStore settings;

    public OrganizationProvisioner(RoleStore roles, DepartmentStore departments, SettingsStore settings) {
        this.roles = roles;
        this.departments = departments;
        this.settings = settings;
    }

    /** @return the owner role, to attach the founding member to. */
    public Role provision(UUID orgId) {
        Role owner = new Role(UUID.randomUUID(), orgId, OWNER, "Owner",
                "Full administrative access across workspace, billing, and security.", 100, true, true,
                List.of(Permissions.ALL));
        roles.insert(owner);
        roles.insert(new Role(UUID.randomUUID(), orgId, ADMIN, "Admin",
                "Manage team members, AI agents, knowledge bases, and integrations.", 80, true, false,
                List.of(Permissions.TEAM_MANAGE, Permissions.AGENTS_MANAGE, Permissions.KB_MANAGE,
                        Permissions.CONVERSATIONS_MANAGE, Permissions.CALLS_MANAGE, Permissions.ANALYTICS_READ,
                        Permissions.SETTINGS_MANAGE)));
        roles.insert(new Role(UUID.randomUUID(), orgId, SUPERVISOR, "Supervisor",
                "Monitor live queues, handle escalations, and review agent performance.", 60, false, false,
                List.of(Permissions.TEAM_READ, Permissions.AGENTS_READ, Permissions.CONVERSATIONS_MANAGE,
                        Permissions.CALLS_READ, Permissions.KB_READ, Permissions.ANALYTICS_READ)));
        roles.insert(new Role(UUID.randomUUID(), orgId, AGENT, "Support Agent",
                "Handle customer conversations, handoffs, and tickets.", 40, true, false,
                List.of(Permissions.CONVERSATIONS_MANAGE, Permissions.KB_READ, Permissions.CALLS_READ)));

        departments.insert(UUID.randomUUID(), orgId, "Customer Support", "Frontline chat and voice escalations");

        Map<String, Object> team = new LinkedHashMap<>();
        team.put("require_admin_approval", false);
        team.put("auto_assign", true);
        team.put("weekly_digest", true);
        team.put("show_online_status", true);
        team.put("default_role", AGENT);
        settings.merge(orgId, "team", team);
        return owner;
    }
}
