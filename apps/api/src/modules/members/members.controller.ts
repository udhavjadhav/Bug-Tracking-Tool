import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { membersService } from "./members.service";

export const membersController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await membersService.list(uid(req), req.params.id)),
  ),
  add: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await membersService.add(uid(req), req.params.id, req.body),
      "Member added",
      201,
    ),
  ),
  updateRole: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await membersService.updateRole(uid(req), req.params.id, req.params.memberId, req.body),
      "Member role updated",
    ),
  ),
  getProfile: asyncHandler(async (req, res) =>
    sendSuccess(res, await membersService.getProfile(uid(req), req.params.id, req.params.userId)),
  ),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await membersService.remove(uid(req), req.params.id, req.params.memberId),
      "Member removed",
    ),
  ),
};
