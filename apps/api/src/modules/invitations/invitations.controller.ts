import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { invitationsService } from "./invitations.service";

export const invitationsController = {
  // Workspace-scoped (mounted at /workspaces/:id/invitations)
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.list(uid(req), req.params.id))),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.create(uid(req), req.params.id, req.body), "Invitation created", 201)),
  cancel: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.cancel(uid(req), req.params.id, req.params.invitationId), "Invitation canceled")),

  // Token-scoped (mounted at /invitations)
  getByToken: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.getByToken(req.params.token))),
  accept: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.accept(uid(req), req.body.token), "Invitation accepted")),
  reject: asyncHandler(async (req, res) =>
    sendSuccess(res, await invitationsService.reject(req.body.token), "Invitation rejected")),
};
