import { Router } from "express";
import { addMemberSchema, updateMemberRoleSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { membersController } from "./members.controller";

// Mounted at /workspaces/:id/members (mergeParams exposes the parent :id).
const router = Router({ mergeParams: true });
router.get("/", membersController.list);
router.get("/:userId", membersController.getProfile);
router.post("/", validate(addMemberSchema), membersController.add);
router.patch("/:memberId", validate(updateMemberRoleSchema), membersController.updateRole);
router.delete("/:memberId", membersController.remove);
export default router;
