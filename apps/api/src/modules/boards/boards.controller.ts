import { ApiError } from "../../utils/ApiError";
import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { boardsService } from "./boards.service";

export const boardsController = {
  list: asyncHandler(async (req, res) => {
    const projectId = q(req).projectId;
    if (!projectId) throw ApiError.badRequest("projectId query parameter is required");
    sendSuccess(res, await boardsService.list(uid(req), String(projectId)));
  }),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await boardsService.create(uid(req), req.body), "Board created", 201),
  ),
  getById: asyncHandler(async (req, res) =>
    sendSuccess(res, await boardsService.getById(uid(req), req.params.id)),
  ),
  update: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await boardsService.update(uid(req), req.params.id, req.body),
      "Board updated",
    ),
  ),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await boardsService.remove(uid(req), req.params.id), "Board deleted"),
  ),

  createColumn: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await boardsService.createColumn(uid(req), req.params.id, req.body),
      "Column created",
      201,
    ),
  ),
  updateColumn: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await boardsService.updateColumn(uid(req), req.params.id, req.params.columnId, req.body),
      "Column updated",
    ),
  ),
  deleteColumn: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await boardsService.deleteColumn(
        uid(req),
        req.params.id,
        req.params.columnId,
        q(req).targetColumnId ? String(q(req).targetColumnId) : undefined,
      ),
      "Column deleted",
    ),
  ),
  reorderColumns: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await boardsService.reorderColumns(uid(req), req.params.id, req.body.columnIds),
      "Columns reordered",
    ),
  ),
};
