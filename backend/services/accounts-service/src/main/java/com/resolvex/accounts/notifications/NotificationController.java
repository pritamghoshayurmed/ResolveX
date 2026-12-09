package com.resolvex.accounts.notifications;

import com.resolvex.accounts.api.Dtos.NotificationList;
import com.resolvex.common.security.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The workspace activity feed shown under the bell; read state is per member. */
@RestController
public class NotificationController {

    private final NotificationStore notifications;

    public NotificationController(NotificationStore notifications) {
        this.notifications = notifications;
    }

    @GetMapping("/v1/notifications")
    public NotificationList list(@RequestParam(required = false) Integer limit) {
        CurrentUser user = CurrentUser.get();
        int size = limit == null ? 20 : Math.max(1, Math.min(limit, 100));
        return new NotificationList(notifications.recent(user.orgId(), user.userId(), size),
                notifications.unreadCount(user.orgId(), user.userId()));
    }

    @PostMapping("/v1/notifications/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead() {
        CurrentUser user = CurrentUser.get();
        notifications.markAllRead(user.orgId(), user.userId());
    }

    @Scheduled(cron = "0 23 3 * * *")
    public void purge() {
        notifications.purgeOld();
    }
}
