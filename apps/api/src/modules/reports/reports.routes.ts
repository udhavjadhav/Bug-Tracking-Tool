import { Router } from "express";
import { reportsController } from "./reports.controller";

const router = Router();
router.get("/overview", reportsController.overview);
export default router;
