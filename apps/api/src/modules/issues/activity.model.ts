import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const activitySchema = new Schema(
  {
    issueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    field: { type: String },
    oldValue: { type: String },
    newValue: { type: String },
    message: { type: String, required: true },
  },
  { timestamps: true },
);
activitySchema.index({ issueId: 1, createdAt: -1 });
applyToJSON(activitySchema);
export const Activity = mongoose.models.Activity || mongoose.model("Activity", activitySchema);
export type ActivityDoc = InstanceType<typeof Activity>;
