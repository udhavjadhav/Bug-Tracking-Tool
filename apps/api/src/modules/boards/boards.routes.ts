import { Router } from "express";
import {
  createBoardSchema,
  createColumnSchema,
  reorderColumnsSchema,
  updateColumnSchema,
} from "@frugal/shared-validation";
import { z } from "zod";
import { validate } from "../../middleware/validate";
import { boardsController } from "./boards.controller";

// No updateBoardSchema exists in the shared contract; validate loosely here.
const updateBoardSchema = z.object({ name: z.string().min(1).optional() }).passthrough();

const router = Router();
router.get("/", boardsController.list);
router.post("/", validate(createBoardSchema), boardsController.create);
router.get("/:id", boardsController.getById);
router.patch("/:id", validate(updateBoardSchema), boardsController.update);
router.delete("/:id", boardsController.remove);
router.post("/:id/columns", validate(createColumnSchema), boardsController.createColumn);
router.post(
  "/:id/columns/reorder",
  validate(reorderColumnsSchema),
  boardsController.reorderColumns,
);
router.patch("/:id/columns/:columnId", validate(updateColumnSchema), boardsController.updateColumn);
router.delete("/:id/columns/:columnId", boardsController.deleteColumn);
export default router;
