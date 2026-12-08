package com.resolvex.accounts.team;

import com.resolvex.accounts.api.Dtos.AcceptInvitationRequest;
import com.resolvex.accounts.api.Dtos.AcceptInvitationResult;
import com.resolvex.accounts.api.Dtos.CreateDepartmentRequest;
import com.resolvex.accounts.api.Dtos.CreateInvitationRequest;
import com.resolvex.accounts.api.Dtos.CreateRoleRequest;
import com.resolvex.accounts.api.Dtos.DepartmentDto;
import com.resolvex.accounts.api.Dtos.InvitationDto;
import com.resolvex.accounts.api.Dtos.InvitationList;
import com.resolvex.accounts.api.Dtos.MemberDto;
import com.resolvex.accounts.api.Dtos.MemberList;
import com.resolvex.accounts.api.Dtos.PermissionDto;
import com.resolvex.accounts.api.Dtos.RoleDto;
import com.resolvex.accounts.api.Dtos.TeamOverview;
import com.resolvex.accounts.store.MembershipStore.MemberFilter;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Permissions;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TeamController {

    private final TeamService team;

    public TeamController(TeamService team) {
        this.team = team;
    }

    @GetMapping("/v1/team/overview")
    @PreAuthorize("@perm.has('team:read')")
    public TeamOverview overview() {
        return team.overview(CurrentUser.get());
    }

    @GetMapping("/v1/team/members")
    @PreAuthorize("@perm.has('team:read')")
    public MemberList members(@RequestParam(required = false) Integer page,
                              @RequestParam(name = "per_page", required = false) Integer perPage,
                              @RequestParam(required = false) String q,
                              @RequestParam(required = false) String presence,
                              @RequestParam(name = "role_id", required = false) UUID roleId,
                              @RequestParam(name = "department_id", required = false) UUID departmentId,
                              @RequestParam(required = false) String status) {
        return team.listMembers(CurrentUser.get(), new MemberFilter(q, presence, roleId, departmentId, status),
                page, perPage);
    }

    /** Members may update their own presence; everything else is checked in the service. */
    @PatchMapping("/v1/team/members/{membershipId}")
    public MemberDto updateMember(@PathVariable UUID membershipId, @RequestBody Map<String, Object> body) {
        return team.updateMember(CurrentUser.get(), membershipId, body);
    }

    @DeleteMapping("/v1/team/members/{membershipId}")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable UUID membershipId) {
        team.removeMember(CurrentUser.get(), membershipId);
    }

    @GetMapping("/v1/roles")
    @PreAuthorize("@perm.has('team:read')")
    public List<RoleDto> roles() {
        return team.listRoles(CurrentUser.get());
    }

    @PostMapping("/v1/roles")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public RoleDto createRole(@Valid @RequestBody CreateRoleRequest request) {
        return team.createRole(CurrentUser.get(), request);
    }

    @DeleteMapping("/v1/roles/{roleId}")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRole(@PathVariable UUID roleId) {
        team.deleteRole(CurrentUser.get(), roleId);
    }

    @GetMapping("/v1/permissions")
    public List<PermissionDto> permissions() {
        return Permissions.CATALOG.stream()
                .map(p -> new PermissionDto(p.key(), p.category(), p.description()))
                .toList();
    }

    @GetMapping("/v1/departments")
    @PreAuthorize("@perm.has('team:read')")
    public List<DepartmentDto> departments() {
        return team.listDepartments(CurrentUser.get());
    }

    @PostMapping("/v1/departments")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public DepartmentDto createDepartment(@Valid @RequestBody CreateDepartmentRequest request) {
        return team.createDepartment(CurrentUser.get(), request);
    }

    @DeleteMapping("/v1/departments/{departmentId}")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDepartment(@PathVariable UUID departmentId) {
        team.deleteDepartment(CurrentUser.get(), departmentId);
    }

    @GetMapping("/v1/invitations")
    @PreAuthorize("@perm.has('team:read')")
    public InvitationList invitations() {
        return new InvitationList(team.listInvitations(CurrentUser.get()));
    }

    @PostMapping("/v1/invitations")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public InvitationDto invite(@Valid @RequestBody CreateInvitationRequest request) {
        return team.invite(CurrentUser.get(), request);
    }

    @PostMapping("/v1/invitations/{invitationId}/approve")
    @PreAuthorize("@perm.has('team:manage')")
    public InvitationDto approve(@PathVariable UUID invitationId) {
        return team.approveInvitation(CurrentUser.get(), invitationId);
    }

    @DeleteMapping("/v1/invitations/{invitationId}")
    @PreAuthorize("@perm.has('team:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@PathVariable UUID invitationId) {
        team.revokeInvitation(CurrentUser.get(), invitationId);
    }

    /** Any signed-in user can accept an invitation addressed to their email. */
    @PostMapping("/v1/invitations/accept")
    public AcceptInvitationResult accept(@Valid @RequestBody AcceptInvitationRequest request) {
        return team.acceptInvitation(CurrentUser.get(), request.token());
    }
}
