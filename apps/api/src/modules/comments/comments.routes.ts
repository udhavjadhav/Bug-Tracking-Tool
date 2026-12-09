import { Router } from "express";
import { createCommentSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { commentsController } from "./comments.controller";

// Mounted at /issues/:id/comments (mergeParams exposes the parent :id).
const router = Router({ mergeParams: true });
router.get("/", commentsController.list);
router.post("/", validate(createCommentSchema), commentsController.create);
router.patch("/:commentId", validate(createCommentSchema), commentsController.update);
router.delete("/:commentId", commentsController.remove);
export default router;
