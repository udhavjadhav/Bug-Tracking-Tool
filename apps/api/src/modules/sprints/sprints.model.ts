import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const sprintSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    name: { type: String, required: true, trim: true },
    goal: { type: String },
    status: { type: String, enum: ["planned", "active", "completed"], default: "planned" },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  { timestamps: true },
);
applyToJSON(sprintSchema);
export const Sprint = mongoose.models.Sprint || mongoose.model("Sprint", sprintSchema);
export type SprintDoc = InstanceType<typeof Sprint>;
