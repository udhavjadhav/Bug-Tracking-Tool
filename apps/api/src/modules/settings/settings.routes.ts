import { Router } from "express";
import { updateSettingsSchema } from "@frugal/shared-validation";
import { validate } from "../../middleware/validate";
import { settingsController } from "./settings.controller";

const router = Router();
router.get("/", settingsController.getMine);
router.patch("/", validate(updateSettingsSchema), settingsController.updateMine);
export default router;
