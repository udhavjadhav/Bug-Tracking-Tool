import { Router } from "express";
import {
  completeSprintSchema,
  createSprintSchema,
  updateSprintSchema,
} from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { sprintsController } from "./sprints.controller";

const router = Router();
router.get("/", sprintsController.list);
router.post("/", validate(createSprintSchema), sprintsController.create);
router.get("/:id", sprintsController.getById);
router.patch("/:id", validate(updateSprintSchema), sprintsController.update);
router.delete("/:id", sprintsController.remove);
router.post("/:id/start", sprintsController.start);
router.post("/:id/complete", validate(completeSprintSchema), sprintsController.complete);
router.get("/:id/report", sprintsController.report);
export default router;
