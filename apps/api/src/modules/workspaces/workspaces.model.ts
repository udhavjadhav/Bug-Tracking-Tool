import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, index: true },
    description: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
applyToJSON(workspaceSchema);
export const Workspace = mongoose.models.Workspace || mongoose.model("Workspace", workspaceSchema);
export type WorkspaceDoc = InstanceType<typeof Workspace>;
