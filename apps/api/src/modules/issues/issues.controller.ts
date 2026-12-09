import { asyncHandler, q, sendSuccess, uid } from "../../utils/http";
import { issuesService } from "./issues.service";

export const issuesController = {
  list: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.list(uid(req), q(req))),
  ),
  create: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.create(uid(req), req.body), "Issue created", 201),
  ),
  getById: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.getById(uid(req), req.params.id)),
  ),
  update: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.update(uid(req), req.params.id, req.body),
      "Issue updated",
    ),
  ),
  remove: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.remove(uid(req), req.params.id), "Issue deleted"),
  ),
  move: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.move(uid(req), req.params.id, req.body), "Issue moved"),
  ),
  watch: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.watch(uid(req), req.params.id), "Watching issue"),
  ),
  unwatch: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.unwatch(uid(req), req.params.id),
      "Stopped watching issue",
    ),
  ),
  listSubtasks: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.listSubtasks(uid(req), req.params.id)),
  ),
  listActivity: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.listActivity(uid(req), req.params.id)),
  ),
  addAttachment: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.addAttachment(uid(req), req.params.id, req.body),
      "Attachment added",
      201,
    ),
  ),
  listAttachments: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.listAttachments(uid(req), req.params.id)),
  ),
  removeAttachment: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.removeAttachment(uid(req), req.params.id, req.params.attachmentId),
      "Attachment removed",
    ),
  ),
  createLink: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.createLink(uid(req), req.params.id, req.body),
      "Link created",
      201,
    ),
  ),
  listLinks: asyncHandler(async (req, res) =>
    sendSuccess(res, await issuesService.listLinks(uid(req), req.params.id)),
  ),
  removeLink: asyncHandler(async (req, res) =>
    sendSuccess(
      res,
      await issuesService.removeLink(uid(req), req.params.id, req.params.linkId),
      "Link removed",
    ),
  ),
};
