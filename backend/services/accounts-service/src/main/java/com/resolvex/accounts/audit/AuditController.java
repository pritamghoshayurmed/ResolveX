package com.resolvex.accounts.audit;

import com.resolvex.accounts.api.Dtos.AuditLogList;
import com.resolvex.accounts.store.AuditStore;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.Paging;
import com.resolvex.common.web.Paging.PageMeta;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuditController {

    private final AuditStore audit;

    public AuditController(AuditStore audit) {
        this.audit = audit;
    }

    @GetMapping("/v1/audit-logs")
    @PreAuthorize("@perm.has('team:read')")
    public AuditLogList list(@RequestParam(required = false) Integer page,
                             @RequestParam(name = "per_page", required = false) Integer perPage) {
        CurrentUser user = CurrentUser.get();
        int p = Paging.page(page);
        int size = Paging.perPage(perPage, 20);
        return new AuditLogList(audit.page(user.orgId(), size, Paging.offset(p, size)),
                PageMeta.of(p, size, audit.count(user.orgId())));
    }
}
