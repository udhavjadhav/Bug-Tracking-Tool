import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { notificationsService } from "./notifications.service";

export const notificationsController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await notificationsService.listMine(uid(req), q(req).limit)),
  ),
  markRead: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await notificationsService.markRead(uid(req), req.params.id),
      "Notification marked as read",
    ),
  ),
  markUnread: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await notificationsService.markUnread(uid(req), req.params.id),
      "Notification marked as unread",
    ),
  ),
  markAllRead: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await notificationsService.markAllRead(uid(req)),
      "All notifications marked as read",
    ),
  ),
};
