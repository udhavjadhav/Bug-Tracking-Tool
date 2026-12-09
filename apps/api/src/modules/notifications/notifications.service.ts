import { emitToUser } from "../../config/socket";
import { ApiError } from "../../utils/ApiError";
import { notificationToDTO } from "../../utils/mappers";
import { Notification } from "./notifications.model";
import { notificationRepository } from "./notifications.repository";

export const notificationsService = {
  async createAndEmit(
    userId: string,
    data: { type?: string; title: string; body?: string; link?: string },
  ) {
    const doc = await Notification.create({ userId, ...data });
    const dto = notificationToDTO(doc);
    emitToUser(userId, "notification:created", dto);
    return dto;
  },

  async listMine(userId: string, limitRaw?: unknown) {
    const limit = Math.min(100, Math.max(1, parseInt(String(limitRaw ?? "50"), 10) || 50));
    const docs = await notificationRepository.findByUser(userId, limit);
    return docs.map(notificationToDTO);
  },

  async markRead(userId: string, id: string) {
    const doc = await Notification.findOne({ _id: id, userId });
    if (!doc) throw ApiError.notFound("Notification not found");
    doc.isRead = true;
    await doc.save();
    return notificationToDTO(doc);
  },

  async markUnread(userId: string, id: string) {
    const doc = await Notification.findOne({ _id: id, userId });
    if (!doc) throw ApiError.notFound("Notification not found");
    doc.isRead = false;
    await doc.save();
    return notificationToDTO(doc);
  },

  async markAllRead(userId: string) {
    const result = await Notification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true } },
    );
    return { updated: result.modifiedCount };
  },
};
