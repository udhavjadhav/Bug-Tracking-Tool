import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { labelsService } from "./labels.service";

export const labelsController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await labelsService.list(uid(req), req.params.id))),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await labelsService.create(uid(req), req.params.id, req.body), "Label created", 201)),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await labelsService.remove(uid(req), req.params.id, req.params.labelId), "Label deleted")),
};
