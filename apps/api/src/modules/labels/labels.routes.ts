import { Router } from "express";
import { createLabelSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { labelsController } from "./labels.controller";

// Mounted at /projects/:id/labels (mergeParams exposes the parent :id).
const router = Router({ mergeParams: true });
router.get("/", labelsController.list);
router.post("/", validate(createLabelSchema), labelsController.create);
router.delete("/:labelId", labelsController.remove);
export default router;
