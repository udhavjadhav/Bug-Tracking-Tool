import { Router } from "express";
import { createProjectMemberSchema, updateProjectMemberSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { projectMembersController } from "./projectMembers.controller";

// Mounted at /projects/:id/members (mergeParams exposes the parent :id).
const router = Router({ mergeParams: true });
router.get("/", projectMembersController.list);
router.post("/", validate(createProjectMemberSchema), projectMembersController.add);
router.patch(
  "/:memberId",
  validate(updateProjectMemberSchema),
  projectMembersController.updateRole,
);
router.delete("/:memberId", projectMembersController.remove);
export default router;
