import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const attachmentSchema = new Schema(
  {
    issueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);
applyToJSON(attachmentSchema);
export const Attachment =
  mongoose.models.Attachment || mongoose.model("Attachment", attachmentSchema);
export type AttachmentDoc = InstanceType<typeof Attachment>;
