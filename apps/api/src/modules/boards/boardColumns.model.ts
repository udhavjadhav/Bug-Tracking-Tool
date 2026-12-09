import mongoose, { Schema } from "mongoose";
import { ISSUE_STATUSES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const boardColumnSchema = new Schema(
  {
    boardId: { type: Schema.Types.ObjectId, ref: "Board", required: true, index: true },
    title: { type: String, required: true, trim: true },
    status: { type: String, enum: [...ISSUE_STATUSES], required: true },
    position: { type: Number, default: 0 },
  },
  { timestamps: true },
);
applyToJSON(boardColumnSchema);
export const BoardColumn =
  mongoose.models.BoardColumn || mongoose.model("BoardColumn", boardColumnSchema);
export type BoardColumnDoc = InstanceType<typeof BoardColumn>;
