import { Router } from "express";
import { createProjectSchema, updateProjectSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { projectsController } from "./projects.controller";

const router = Router();
router.get("/", projectsController.list);
router.post("/", validate(createProjectSchema), projectsController.create);
router.get("/:id", projectsController.getById);
router.patch("/:id", validate(updateProjectSchema), projectsController.update);
router.delete("/:id", projectsController.remove);
export default router;
