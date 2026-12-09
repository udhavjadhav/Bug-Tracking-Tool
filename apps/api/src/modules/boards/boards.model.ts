import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const boardSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);
applyToJSON(boardSchema);
export const Board = mongoose.models.Board || mongoose.model("Board", boardSchema);
export type BoardDoc = InstanceType<typeof Board>;
