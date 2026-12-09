import { asyncHandler, sendSuccess, uid } from "../../utils/http";
import { commentsService } from "./comments.service";

export const commentsController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await commentsService.list(uid(req), req.params.id)),
  ),
  create: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await commentsService.create(uid(req), req.params.id, req.body),
      "Comment created",
      201,
    ),
  ),
  update: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await commentsService.update(uid(req), req.params.id, req.params.commentId, req.body),
      "Comment updated",
    ),
  ),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await commentsService.remove(uid(req), req.params.id, req.params.commentId),
      "Comment deleted",
    ),
  ),
};
