import mongoose, { Schema } from "mongoose";
import { MEMBER_ROLES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const invitationSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: [...MEMBER_ROLES], default: "member" },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "expired"],
      default: "pending",
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
applyToJSON(invitationSchema);
export const Invitation =
  mongoose.models.Invitation || mongoose.model("Invitation", invitationSchema);
export type InvitationDoc = InstanceType<typeof Invitation>;
