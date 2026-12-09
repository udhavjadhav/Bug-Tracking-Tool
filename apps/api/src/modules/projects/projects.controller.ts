import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { projectsService } from "./projects.service";

export const projectsController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectsService.list(uid(req), q(req).workspaceId))),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectsService.create(uid(req), req.body), "Project created", 201)),
  getById: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectsService.getById(uid(req), req.params.id))),
  update: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectsService.update(uid(req), req.params.id, req.body), "Project updated")),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectsService.remove(uid(req), req.params.id), "Project deleted")),
};
