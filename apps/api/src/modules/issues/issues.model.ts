import mongoose, { Schema } from "mongoose";
import { ISSUE_PRIORITIES, ISSUE_STATUSES, ISSUE_TYPES } from "@frugal/shared-types";
import { applyToJSON } from "../../utils/mappers";

const issueSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    boardId: { type: Schema.Types.ObjectId, ref: "Board", index: true },
    sprintId: { type: Schema.Types.ObjectId, ref: "Sprint", index: true },
    parentId: { type: Schema.Types.ObjectId, ref: "Issue", index: true },
    issueKey: { type: String, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },
    type: { type: String, enum: [...ISSUE_TYPES], default: "task" },
    status: { type: String, enum: [...ISSUE_STATUSES], default: "backlog", index: true },
    priority: { type: String, enum: [...ISSUE_PRIORITIES], default: "medium" },
    assigneeId: { type: Schema.Types.ObjectId, ref: "User" },
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    labels: { type: [{ type: Schema.Types.ObjectId, ref: "Label" }], default: [] },
    watchers: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    storyPoints: { type: Number },
    position: { type: Number, default: 0 },
    startDate: { type: Date },
    dueDate: { type: Date },
  },
  { timestamps: true },
);
issueSchema.index({ projectId: 1, status: 1 });
issueSchema.index({ assigneeId: 1, status: 1 });
issueSchema.index({ dueDate: 1 });
applyToJSON(issueSchema);
export const Issue = mongoose.models.Issue || mongoose.model("Issue", issueSchema);
export type IssueDoc = InstanceType<typeof Issue>;

const commentSchema = new Schema(
  {
    issueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true },
  },
  { timestamps: true },
);
commentSchema.index({ issueId: 1, createdAt: 1 });
applyToJSON(commentSchema);
export const Comment = mongoose.models.Comment || mongoose.model("Comment", commentSchema);
export type CommentDoc = InstanceType<typeof Comment>;
