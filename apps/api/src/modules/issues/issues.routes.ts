import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  createAttachmentSchema,
  createIssueLinkSchema,
  createIssueSchema,
  moveIssueSchema,
  paginationSchema,
  updateIssueSchema,
} from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { issuesController } from "./issues.controller";

/**
 * Pagination is validated against the shared schema when possible, but never
 * rejects the request: the controller re-parses page/limit defensively.
 */
function validatePagination(req: Request, _res: Response, next: NextFunction): void {
  try {
    const parsed = paginationSchema.safeParse({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    if (parsed.success) req.validatedQuery = parsed.data as Record<string, unknown>;
  } catch {
    /* fall back to raw query parsing in the controller */
  }
  next();
}

const router = Router();
router.get("/", validatePagination, issuesController.list);
router.post("/", validate(createIssueSchema), issuesController.create);
router.get("/:id", issuesController.getById);
router.patch("/:id", validate(updateIssueSchema), issuesController.update);
router.delete("/:id", issuesController.remove);
router.post("/:id/move", validate(moveIssueSchema), issuesController.move);
router.post("/:id/watch", issuesController.watch);
router.delete("/:id/watch", issuesController.unwatch);
router.get("/:id/subtasks", issuesController.listSubtasks);
router.get("/:id/activity", issuesController.listActivity);
router.get("/:id/attachments", issuesController.listAttachments);
router.post("/:id/attachments", validate(createAttachmentSchema), issuesController.addAttachment);
router.delete("/:id/attachments/:attachmentId", issuesController.removeAttachment);
router.get("/:id/links", issuesController.listLinks);
router.post("/:id/links", validate(createIssueLinkSchema), issuesController.createLink);
router.delete("/:id/links/:linkId", issuesController.removeLink);
export default router;
