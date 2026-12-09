import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "issue_assigned",
        "issue_commented",
        "issue_status_changed",
        "workspace_invited",
        "mention",
        "system",
      ],
      default: "system",
    },
    title: { type: String, required: true },
    body: { type: String },
    link: { type: String },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
applyToJSON(notificationSchema);
export const Notification =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
export type NotificationDoc = InstanceType<typeof Notification>;
