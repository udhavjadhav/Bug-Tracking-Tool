import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const projectSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String },
    status: { type: String, enum: ["active", "archived", "completed"], default: "active" },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    leadId: { type: Schema.Types.ObjectId, ref: "User" },
    startDate: { type: Date },
    endDate: { type: Date },
    counter: { type: Number, default: 0 },
  },
  { timestamps: true },
);
applyToJSON(projectSchema);
export const Project = mongoose.models.Project || mongoose.model("Project", projectSchema);
export type ProjectDoc = InstanceType<typeof Project>;
