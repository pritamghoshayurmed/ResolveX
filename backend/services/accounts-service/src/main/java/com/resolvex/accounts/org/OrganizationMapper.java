package com.resolvex.accounts.org;

import com.resolvex.accounts.api.Dtos.OrganizationDto;
import com.resolvex.accounts.api.Dtos.RoleSummary;
import com.resolvex.accounts.api.Dtos.UserDto;
import com.resolvex.accounts.store.OrganizationStore.Organization;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.UserStore.User;

public final class OrganizationMapper {

    private OrganizationMapper() {
    }

    public static OrganizationDto toDto(Organization org) {
        return new OrganizationDto(org.id(), org.name(), org.slug(), org.industry(), org.plan(), org.planStatus(),
                org.trialEndsAt());
    }

    public static UserDto toDto(User user) {
        return new UserDto(user.id(), user.fullName(), user.email(), user.avatarUrl(), user.emailVerified(),
                user.status());
    }

    public static RoleSummary toSummary(Role role) {
        return new RoleSummary(role.id(), role.key(), role.name(), role.rank());
    }
}
