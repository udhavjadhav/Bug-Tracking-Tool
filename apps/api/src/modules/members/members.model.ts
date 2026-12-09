import mongoose, { Schema } from "mongoose";
import { MEMBER_ROLES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const memberSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: [...MEMBER_ROLES], default: "member" },
  },
  { timestamps: true },
);
memberSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
applyToJSON(memberSchema);
export const WorkspaceMember =
  mongoose.models.WorkspaceMember || mongoose.model("WorkspaceMember", memberSchema);
export type WorkspaceMemberDoc = InstanceType<typeof WorkspaceMember>;
