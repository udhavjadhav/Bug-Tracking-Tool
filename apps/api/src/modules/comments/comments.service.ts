/* eslint-disable @typescript-eslint/no-explicit-any */
import { emitToProject, emitToWorkspace } from "../../config/socket";
import { assertWorkspaceNotViewer, getIssueForUser } from "../../utils/access";
import { logActivity } from "../../utils/activity";
import { ApiError } from "../../utils/ApiError";
import { commentToDTO, userToDTO } from "../../utils/mappers";
import { notifyMany } from "../../utils/notify";
import { Comment } from "../issues/issues.model";
import { memberRepository } from "../members/members.repository";
import { commentRepository } from "./comments.repository";

function withAuthor(comment: any) {
  const dto: any = commentToDTO(comment);
  const populated = comment?.authorId;
  if (populated && typeof populated === "object" && populated._id) {
    dto.authorId = populated._id.toString();
    dto.author = userToDTO(populated);
  }
  return dto;
}

/** Mention syntax: `@[Display Name]` — notifies matching workspace members (excluding the author). */
async function notifyMentions(workspaceId: string, authorId: string, body: string, issue: any) {
  const names = [
    ...new Set([...body.matchAll(/@\[([^\]]+)\]/g)].map((m) => m[1].trim().toLowerCase())),
  ];
  if (names.length === 0) return;
  const members = await memberRepository.findByWorkspace(workspaceId);
  const targets = members
    .filter((m: any) => {
      const user = m.userId;
      return (
        user &&
        typeof user === "object" &&
        names.includes(String(user.name).toLowerCase()) &&
        user._id.toString() !== authorId
      );
    })
    .map((m: any) => m.userId._id.toString());
  await notifyMany(
    targets,
    "mention",
    "You were mentioned",
    `${issue.issueKey ?? "Issue"}: ${issue.title}`,
    `/issues/${issue._id}`,
  );
}

function emitCommentEvent(payload: unknown, workspaceId: string, projectId: string) {
  emitToWorkspace(workspaceId, "comment:added", payload);
  emitToProject(projectId, "comment:added", payload);
}

export const commentsService = {
  async list(userId: string, issueId: string) {
    await getIssueForUser(userId, issueId);
    const docs = await commentRepository.findByIssue(issueId);
    return docs.map(withAuthor);
  },

  async create(userId: string, issueId: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Comment.create({ issueId: issue._id, authorId: userId, body: input.body });
    const recipients = [issue.reporterId.toString(), issue.assigneeId?.toString()].filter(
      (id) => id && id !== userId,
    );
    await notifyMany(
      recipients,
      "issue_commented",
      "New comment on an issue",
      `"${issue.title}": ${String(input.body).slice(0, 120)}`,
      `/issues/${issue._id}`,
    );
    await notifyMentions(project.workspaceId.toString(), userId, String(input.body), issue);
    await logActivity(issue._id.toString(), userId, "comment", "commented on this issue");
    const dto = withAuthor(await doc.populate("authorId"));
    emitCommentEvent(
      { issueId: issue._id.toString(), comment: dto },
      project.workspaceId.toString(),
      project._id.toString(),
    );
    return dto;
  },

  async update(userId: string, issueId: string, commentId: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Comment.findOne({ _id: commentId, issueId: issue._id });
    if (!doc) throw ApiError.notFound("Comment not found");
    if (doc.authorId.toString() !== userId) {
      throw ApiError.forbidden("You can only edit your own comments");
    }
    doc.body = input.body;
    await doc.save();
    await notifyMentions(project.workspaceId.toString(), userId, String(input.body), issue);
    await logActivity(issue._id.toString(), userId, "comment", "edited a comment");
    const dto = withAuthor(await doc.populate("authorId"));
    emitCommentEvent(
      { issueId: issue._id.toString(), comment: dto },
      project.workspaceId.toString(),
      project._id.toString(),
    );
    return dto;
  },

  async remove(userId: string, issueId: string, commentId: string) {
    const { issue, project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Comment.findOne({ _id: commentId, issueId: issue._id });
    if (!doc) throw ApiError.notFound("Comment not found");
    if (doc.authorId.toString() !== userId) {
      throw ApiError.forbidden("You can only delete your own comments");
    }
    await doc.deleteOne();
    await logActivity(issue._id.toString(), userId, "comment", "deleted a comment");
    emitCommentEvent(
      { issueId: issue._id.toString(), commentId },
      project.workspaceId.toString(),
      project._id.toString(),
    );
    return { id: commentId };
  },
};
