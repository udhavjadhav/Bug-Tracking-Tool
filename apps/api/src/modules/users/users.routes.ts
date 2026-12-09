import { Router } from "express";
import { updateUserSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { usersController } from "./users.controller";

const router = Router();
router.get("/me", usersController.getMe);
router.patch("/me", validate(updateUserSchema), usersController.updateMe);
export default router;
