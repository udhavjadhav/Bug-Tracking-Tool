import { createRepository } from "../../utils/baseRepository";
import { Notification } from "./notifications.model";

export const notificationRepository = {
  ...createRepository(Notification),
  findByUser: (userId: string, limit = 50) =>
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(limit),
};
