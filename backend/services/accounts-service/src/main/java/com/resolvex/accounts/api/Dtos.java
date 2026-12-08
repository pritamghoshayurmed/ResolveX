package com.resolvex.accounts.api;

import com.resolvex.common.web.Paging.PageMeta;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Request and response shapes; field names serialize as snake_case to match frontend/src/lib/api-types.ts. */
public final class Dtos {

    private Dtos() {
    }

    // ---- shared shapes ----

    public record UserDto(UUID id, String fullName, String email, String avatarUrl, boolean emailVerified,
                          String status) {
    }

    public record OrganizationDto(UUID id, String name, String slug, String industry, String plan,
                                  String planStatus, Instant trialEndsAt) {
    }

    public record RoleSummary(UUID id, String key, String name, int rank) {
    }

    public record WorkspaceDto(OrganizationDto organization, UUID membershipId, String role, UUID roleId) {
    }

    // ---- auth ----

    public record SignupRequest(
            @NotBlank @Size(max = 120) String fullName,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 128, message = "Password must be at least 8 characters.") String password,
            @NotBlank @Size(max = 120) String organizationName,
            @Size(max = 80) String industry) {
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
    }

    public record SwitchOrgRequest(@NotNull UUID orgId) {
    }

    public record TokenResponse(String accessToken, String tokenType, long expiresIn, UserDto user,
                                OrganizationDto organization, RoleSummary role, List<String> permissions,
                                boolean emailVerified, String csrfToken) {
    }

    public record MeResponse(UserDto user, OrganizationDto activeOrganization, RoleSummary role,
                             List<String> permissions, List<WorkspaceDto> workspaces) {
    }

    // ---- organization ----

    public record UpdateOrganizationRequest(@Size(min = 1, max = 120) String name, @Size(max = 80) String industry) {
    }

    public record PlanInfo(String plan, String planStatus, Instant trialEndsAt, long seatsUsed, Integer seatsLimit,
                           List<String> features) {
    }

    // ---- team ----

    public record MemberDto(UUID id, UUID userId, String name, String email, String avatarUrl, UUID roleId,
                            String role, int roleRank, UUID departmentId, String department, String status,
                            String presence, Instant lastActiveAt, Instant joinedAt) {
    }

    public record MemberList(List<MemberDto> items, PageMeta meta) {
    }

    public record RoleDto(UUID id, String key, String name, String description, int rank, boolean isSystem,
                          boolean isOwner, List<String> permissions, long memberCount) {
    }

    public record PermissionDto(String key, String category, String description) {
    }

    public record CreateRoleRequest(@NotBlank @Size(max = 60) String name, @Size(max = 300) String description,
                                    @NotNull List<String> permissions, Integer rank) {
    }

    public record DepartmentDto(UUID id, String name, String description, long memberCount) {
    }

    public record CreateDepartmentRequest(@NotBlank @Size(max = 80) String name, @Size(max = 300) String description) {
    }

    public record InvitationDto(UUID id, String email, UUID roleId, String role, UUID departmentId,
                                String department, String status, Instant expiresAt, Instant createdAt,
                                String invitedByName, String inviteUrl) {
    }

    public record InvitationList(List<InvitationDto> items) {
    }

    public record CreateInvitationRequest(@NotBlank @Email String email, @NotNull UUID roleId, UUID departmentId) {
    }

    public record AcceptInvitationRequest(@NotBlank String token) {
    }

    public record AcceptInvitationResult(String message, OrganizationDto organization, RoleSummary role) {
    }

    public record DistributionItem(String key, String label, long value, String color) {
    }

    public record TeamOverview(Map<String, Long> kpis, List<DistributionItem> roleDistribution,
                               List<DistributionItem> departmentDistribution,
                               List<DistributionItem> presenceDistribution) {
    }

    // ---- settings & audit ----

    public record SettingsEnvelope(Map<String, Object> settings) {
    }

    public record SettingsSection(String section, Map<String, Object> values) {
    }

    public record AuditLogDto(UUID id, String action, String actorName, String actorEmail, String targetType,
                              String targetId, Map<String, Object> details, Instant createdAt) {
    }

    public record AuditLogList(List<AuditLogDto> items, PageMeta meta) {
    }
}
