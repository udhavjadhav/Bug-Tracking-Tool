import type { NotificationType } from "@frugal/shared-types";
import { emitToUser } from "../config/socket";
import { Notification } from "../modules/notifications/notifications.model";
import { notificationToDTO } from "./mappers";

/** Persist a notification and push it to the user's socket room (`notification:created`). */
export async function notify(
  userId: string | null | undefined,
  type: NotificationType,
  title: string,
  body?: string,
  link?: string,
) {
  if (!userId) return null;
  try {
    const doc = await Notification.create({ userId, type, title, body, link });
    const dto = notificationToDTO(doc);
    emitToUser(userId, "notification:created", dto);
    return dto;
  } catch (err) {
    console.error("[notify] failed to create notification:", err);
    return null;
  }
}

export async function notifyMany(
  userIds: Array<string | null | undefined>,
  type: NotificationType,
  title: string,
  body?: string,
  link?: string,
): Promise<void> {
  const unique = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  for (const id of unique) await notify(id, type, title, body, link);
}
