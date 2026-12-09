import { Router } from "express";
import type { Request, Response } from "express";
import type { HealthStatus } from "@frugal/shared-types";
import { isDBConnected } from "../config/db";
import { requireAuth } from "../middleware/auth";
import authRoutes from "../modules/auth/auth.routes";
import boardsRoutes from "../modules/boards/boards.routes";
import commentsRoutes from "../modules/comments/comments.routes";
import {
  invitationsRouter,
  workspaceInvitationsRouter,
} from "../modules/invitations/invitations.routes";
import issuesRoutes from "../modules/issues/issues.routes";
import labelsRoutes from "../modules/labels/labels.routes";
import membersRoutes from "../modules/members/members.routes";
import notificationsRoutes from "../modules/notifications/notifications.routes";
import projectMembersRoutes from "../modules/projectMembers/projectMembers.routes";
import projectsRoutes from "../modules/projects/projects.routes";
import reportsRoutes from "../modules/reports/reports.routes";
import settingsRoutes from "../modules/settings/settings.routes";
import sprintsRoutes from "../modules/sprints/sprints.routes";
import usersRoutes from "../modules/users/users.routes";
import workspacesRoutes from "../modules/workspaces/workspaces.routes";

export function healthHandler(_req: Request, res: Response): Response {
  const payload: HealthStatus = {
    status: "ok",
    db: isDBConnected() ? "connected" : "disconnected",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
  // Envelope + flat fields, so both `{success,data}` and bare HealthStatus parsers work.
  return res.status(200).json({ success: true, data: payload, ...payload });
}

const router = Router();
router.get("/health", healthHandler);
router.use("/auth", authRoutes);
// Token-public invitation lookup/reject; accept applies requireAuth itself.
router.use("/invitations", invitationsRouter);
router.use(requireAuth);
router.use("/users", usersRoutes);
router.use("/workspaces/:id/members", membersRoutes);
router.use("/workspaces/:id/invitations", workspaceInvitationsRouter);
router.use("/workspaces", workspacesRoutes);
router.use("/projects/:id/members", projectMembersRoutes);
router.use("/projects/:id/labels", labelsRoutes);
router.use("/projects", projectsRoutes);
router.use("/boards", boardsRoutes);
router.use("/issues/:id/comments", commentsRoutes);
router.use("/issues", issuesRoutes);
router.use("/sprints", sprintsRoutes);
router.use("/notifications", notificationsRoutes);
router.use("/reports", reportsRoutes);
router.use("/settings", settingsRoutes);
export default router;
