import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { settingsService } from "./settings.service";

export const settingsController = {
  getMine: asyncHandler(async (req, res) => sendSuccess(res, await settingsService.getMine(uid(req)))),
  updateMine: asyncHandler(async (req, res) =>
    sendSuccess(res, await settingsService.updateMine(uid(req), req.body), "Settings updated")),
};
