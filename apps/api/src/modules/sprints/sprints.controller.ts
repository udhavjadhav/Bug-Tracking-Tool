import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { sprintsService } from "./sprints.service";

export const sprintsController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.list(uid(req), q(req).projectId)),
  ),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.create(uid(req), req.body), "Sprint created", 201),
  ),
  getById: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.getById(uid(req), req.params.id)),
  ),
  update: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await sprintsService.update(uid(req), req.params.id, req.body),
      "Sprint updated",
    ),
  ),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.remove(uid(req), req.params.id), "Sprint deleted"),
  ),
  start: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.start(uid(req), req.params.id), "Sprint started"),
  ),
  complete: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await sprintsService.complete(
        uid(req),
        req.params.id,
        req.body?.moveIncompleteToBacklog ?? true,
      ),
      "Sprint completed",
    ),
  ),
  report: asyncHandler(async (req, res) =>
    sendSuccess(res, await sprintsService.report(uid(req), req.params.id)),
  ),
};
