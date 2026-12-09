import { Router } from "express";
import {
  acceptInvitationSchema,
  createInvitationSchema,
  rejectInvitationSchema,
} from "@frugal/shared-validation";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { invitationsController } from "./invitations.controller";

/** Mounted at /workspaces/:id/invitations (behind global requireAuth; mergeParams exposes :id). */
export const workspaceInvitationsRouter = Router({ mergeParams: true });
workspaceInvitationsRouter.get("/", invitationsController.list);
workspaceInvitationsRouter.post(
  "/",
  validate(createInvitationSchema),
  invitationsController.create,
);
workspaceInvitationsRouter.delete("/:invitationId", invitationsController.cancel);

/** Mounted at /invitations. Accept requires auth; lookup/reject are token-public. */
export const invitationsRouter = Router();
invitationsRouter.get("/:token", invitationsController.getByToken);
invitationsRouter.post(
  "/accept",
  requireAuth,
  validate(acceptInvitationSchema),
  invitationsController.accept,
);
invitationsRouter.post("/reject", validate(rejectInvitationSchema), invitationsController.reject);
