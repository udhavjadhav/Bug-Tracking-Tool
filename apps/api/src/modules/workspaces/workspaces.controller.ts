import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { workspacesService } from "./workspaces.service";

export const workspacesController = {
  list: asyncHandler(async (req, res) => sendSuccess(res, await workspacesService.listForUser(uid(req)))),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await workspacesService.create(uid(req), req.body), "Workspace created", 201)),
  getById: asyncHandler(async (req, res) =>
    sendSuccess(res, await workspacesService.getById(uid(req), req.params.id))),
  update: asyncHandler(async (req, res) =>
    sendSuccess(res, await workspacesService.update(uid(req), req.params.id, req.body), "Workspace updated")),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await workspacesService.remove(uid(req), req.params.id), "Workspace deleted")),
};
