import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const labelSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, default: "#64748b" },
  },
  { timestamps: true },
);
labelSchema.index({ projectId: 1, name: 1 }, { unique: true });
applyToJSON(labelSchema);
export const Label = mongoose.models.Label || mongoose.model("Label", labelSchema);
export type LabelDoc = InstanceType<typeof Label>;
