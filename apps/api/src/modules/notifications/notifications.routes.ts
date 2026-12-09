import { Router } from "express";
import { notificationsController } from "./notifications.controller";

const router = Router();
router.get("/", notificationsController.list);
router.patch("/read-all", notificationsController.markAllRead);
router.patch("/:id/read", notificationsController.markRead);
router.patch("/:id/unread", notificationsController.markUnread);
export default router;
