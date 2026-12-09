import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { usersService } from "./users.service";

export const usersController = {
  getMe: asyncHandler(async (req, res) => sendSuccess(res, await usersService.getMe(uid(req)))),
  updateMe: asyncHandler(async (req, res) =>
    sendSuccess(res, await usersService.updateMe(uid(req), req.body), "Profile updated")),
};
