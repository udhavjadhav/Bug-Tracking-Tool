import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { projectMembersService } from "./projectMembers.service";

export const projectMembersController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectMembersService.list(uid(req), req.params.id))),
  add: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectMembersService.add(uid(req), req.params.id, req.body), "Project member added", 201)),
  updateRole: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectMembersService.updateRole(uid(req), req.params.id, req.params.memberId, req.body), "Project member role updated")),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await projectMembersService.remove(uid(req), req.params.id, req.params.memberId), "Project member removed")),
};
