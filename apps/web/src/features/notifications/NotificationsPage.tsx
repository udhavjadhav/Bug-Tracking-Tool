import { useState } from "react";
import {
  ArrowRightCircle,
  AtSign,
  Bell,
  CheckCheck,
  Info,
  MailOpen,
  MessageSquare,
  Settings as SettingsIcon,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { AppNotification, NotificationType } from "@frugal/shared-types";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/shared";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useMarkNotificationUnread,
  useNotifications,
} from "@/features/notifications/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { cn, formatDateTime } from "@/lib/utils";

const TYPE_ICONS: Record<NotificationType, LucideIcon> = {
  issue_assigned: UserPlus,
  issue_commented: MessageSquare,
  issue_status_changed: ArrowRightCircle,
  workspace_invited: AtSign,
  mention: AtSign,
  system: Info,
};

export function NotificationsPage() {
  const navigate = useNavigate();
  const notificationsQuery = useNotifications();
  const markRead = useMarkNotificationRead();
  const markUnread = useMarkNotificationUnread();
  const markAllRead = useMarkAllNotificationsRead();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const visible =
    filter === "unread" ? notifications.filter((n) => !n.isRead) : notifications;

  function handleOpen(notification: AppNotification) {
    if (!notification.isRead) markRead.mutate(notification.id);
    if (notification.link) navigate(notification.link);
  }

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6">
      <PageHeader
        title="Notifications"
        description={unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link to="/settings">
                <SettingsIcon className="size-4" />
                Preferences
              </Link>
            </Button>
            <Button
              size="sm"
              disabled={unreadCount === 0 || markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              <CheckCheck className="size-4" />
              Mark all read
            </Button>
          </>
        }
      />

      <div className="mb-4 flex gap-2">
        <Button
          variant={filter === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("all")}
        >
          All
        </Button>
        <Button
          variant={filter === "unread" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("unread")}
        >
          Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}
        </Button>
      </div>

      {notificationsQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : notificationsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(notificationsQuery.error)}
          onRetry={() => void notificationsQuery.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === "unread" ? "No unread notifications" : "No notifications yet"}
          description={
            filter === "unread"
              ? "You're all caught up. New mentions, assignments and comments will appear here."
              : "Assignments, mentions, comments and sprint updates will show up here."
          }
        />
      ) : (
        <div className="space-y-2">
          {visible.map((notification) => {
            const Icon = TYPE_ICONS[notification.type] ?? Info;
            return (
              <div
                key={notification.id}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent/50",
                  !notification.isRead && "border-primary/30 bg-accent/40",
                )}
              >
                <button
                  type="button"
                  onClick={() => handleOpen(notification)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
                    <Icon className="size-4 text-muted-foreground" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span className="truncate">{notification.title}</span>
                      {!notification.isRead ? <span className="size-2 shrink-0 rounded-full bg-primary" /> : null}
                    </span>
                    {notification.body ? (
                      <span className="mt-0.5 block truncate text-sm text-muted-foreground">{notification.body}</span>
                    ) : null}
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {formatDateTime(notification.createdAt)}
                    </span>
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                  aria-label={notification.isRead ? "Mark as unread" : "Mark as read"}
                  title={notification.isRead ? "Mark as unread" : "Mark as read"}
                  onClick={() =>
                    notification.isRead
                      ? markUnread.mutate(notification.id)
                      : markRead.mutate(notification.id)
                  }
                >
                  <MailOpen className="size-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
