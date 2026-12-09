import { createRepository } from "../../utils/baseRepository";
import { Activity } from "./activity.model";
import { Attachment } from "./attachment.model";
import { Comment, Issue } from "./issues.model";
import { IssueLink } from "./issueLink.model";

export const issueRepository = {
  ...createRepository(Issue),
  findByTitle: (projectId: string, title: string) => Issue.findOne({ projectId, title }),
};

export const commentRepository = {
  ...createRepository(Comment),
  findByIssue: (issueId: string) =>
    Comment.find({ issueId }).sort({ createdAt: 1 }).populate("authorId"),
};

export const attachmentRepository = {
  ...createRepository(Attachment),
  findByIssue: (issueId: string) => Attachment.find({ issueId }).sort({ createdAt: -1 }),
};

export const activityRepository = {
  ...createRepository(Activity),
  findByIssue: (issueId: string) =>
    Activity.find({ issueId }).sort({ createdAt: -1 }).populate("actorId"),
};

export const issueLinkRepository = {
  ...createRepository(IssueLink),
  findForIssue: (issueId: string) =>
    IssueLink.find({
      $or: [{ sourceIssueId: issueId }, { targetIssueId: issueId }],
    }).sort({ createdAt: -1 }),
  findExact: (sourceIssueId: string, targetIssueId: string, type: string) =>
    IssueLink.findOne({ sourceIssueId, targetIssueId, type }),
};
