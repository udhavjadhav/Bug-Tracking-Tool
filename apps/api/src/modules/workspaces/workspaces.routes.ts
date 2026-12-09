import { Router } from "express";
import { createWorkspaceSchema, updateWorkspaceSchema } from "@frugal/shared-validation";
import { requireWorkspaceRole } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { workspacesController } from "./workspaces.controller";

const router = Router();
router.get("/", workspacesController.list);
router.post("/", validate(createWorkspaceSchema), workspacesController.create);
router.get("/:id", workspacesController.getById);
router.patch("/:id", requireWorkspaceRole(["owner", "admin"]), validate(updateWorkspaceSchema), workspacesController.update);
router.delete("/:id", workspacesController.remove);
export default router;
