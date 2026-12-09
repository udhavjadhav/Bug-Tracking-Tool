import mongoose, { Schema } from "mongoose";
import { ISSUE_LINK_TYPES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const issueLinkSchema = new Schema(
  {
    sourceIssueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    targetIssueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    type: { type: String, enum: [...ISSUE_LINK_TYPES], default: "relates" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
issueLinkSchema.index({ sourceIssueId: 1, targetIssueId: 1, type: 1 }, { unique: true });
applyToJSON(issueLinkSchema);
export const IssueLink =
  mongoose.models.IssueLink || mongoose.model("IssueLink", issueLinkSchema);
export type IssueLinkDoc = InstanceType<typeof IssueLink>;
