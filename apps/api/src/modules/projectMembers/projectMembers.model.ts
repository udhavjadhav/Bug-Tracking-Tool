import mongoose, { Schema } from "mongoose";
import { PROJECT_MEMBER_ROLES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const projectMemberSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: [...PROJECT_MEMBER_ROLES], default: "member" },
  },
  { timestamps: true },
);
projectMemberSchema.index({ projectId: 1, userId: 1 }, { unique: true });
applyToJSON(projectMemberSchema);
export const ProjectMember =
  mongoose.models.ProjectMember || mongoose.model("ProjectMember", projectMemberSchema);
export type ProjectMemberDoc = InstanceType<typeof ProjectMember>;
