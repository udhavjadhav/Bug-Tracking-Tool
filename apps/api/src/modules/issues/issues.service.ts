/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PaginatedResponse } from "@frugal/shared-types";
import { emitToProject, emitToWorkspace } from "../../config/socket";
import { assertWorkspaceNotViewer, getIssueForUser, getProjectForUser } from "../../utils/access";
import { logActivity } from "../../utils/activity";
import { ApiError } from "../../utils/ApiError";
import { paginationMeta, parsePagination } from "../../utils/http";
import {
  activityToDTO,
  attachmentToDTO,
  issueLinkToDTO,
  issueToDTO,
  userToDTO,
} from "../../utils/mappers";
import { notify } from "../../utils/notify";
import { Board } from "../boards/boards.model";
import { Label } from "../labels/label.model";
import { Project } from "../projects/projects.model";
import { Activity } from "./activity.model";
import { Attachment } from "./attachment.model";
import { Comment, Issue } from "./issues.model";
import { IssueLink } from "./issueLink.model";
import { activityRepository, attachmentRepository, issueLinkRepository } from "./issues.repository";
import { memberRepository } from "../members/members.repository";
import { projectRepository } from "../projects/projects.repository";

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function withRelations(issue: any) {
  const dto: any = issueToDTO(issue);
  const assignee = issue?.assigneeId;
  if (assignee && typeof assignee === "object" && assignee._id) {
    dto.assigneeId = assignee._id.toString();
    dto.assignee = userToDTO(assignee);
  }
  const reporter = issue?.reporterId;
  if (reporter && typeof reporter === "object" && reporter._id) {
    dto.reporterId = reporter._id.toString();
    dto.reporter = userToDTO(reporter);
  }
  if (Array.isArray(dto.labels)) {
    dto.labels = dto.labels.map((label: any) =>
      typeof label === "string" ? label : { id: label.id, name: label.name, color: label.color },
    );
  }
  if (!Array.isArray(dto.watchers)) dto.watchers = [];
  return dto;
}

async function populateIssue(doc: any) {
  await doc.populate("assigneeId");
  await doc.populate("reporterId");
  await doc.populate("labels");
  return withRelations(doc);
}

function emitIssueEvent(event: string, payload: unknown, project: any) {
  emitToWorkspace(project.workspaceId.toString(), event, payload);
  emitToProject(project._id.toString(), event, payload);
}

async function resolveLabelIds(projectId: string, labelIds: unknown): Promise<string[]> {
  if (!Array.isArray(labelIds) || labelIds.length === 0) return [];
  const unique = [...new Set(labelIds.map(String))];
  const found = await Label.find({ _id: { $in: unique }, projectId }).select("_id");
  if (found.length !== unique.length) {
    throw ApiError.badRequest("One or more labels do not belong to this project");
  }
  return unique;
}

async function nextPosition(projectId: string, status: string, boardId?: string): Promise<number> {
  const filter: Record<string, unknown> = { projectId, status };
  if (boardId) filter.boardId = boardId;
  const last = await Issue.findOne(filter).sort({ position: -1 }).select("position");
  return (last?.position ?? -1) + 1;
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

async function deleteIssuesCascade(issueIds: any[]): Promise<void> {
  if (issueIds.length === 0) return;
  await Comment.deleteMany({ issueId: { $in: issueIds } });
  await Attachment.deleteMany({ issueId: { $in: issueIds } });
  await Activity.deleteMany({ issueId: { $in: issueIds } });
  await IssueLink.deleteMany({
    $or: [{ sourceIssueId: { $in: issueIds } }, { targetIssueId: { $in: issueIds } }],
  });
  await Issue.deleteMany({ _id: { $in: issueIds } });
}

export const issuesService = {
  async list(userId: string, query: Record<string, any>): Promise<PaginatedResponse<any>> {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};

    if (query.projectId) {
      await getProjectForUser(userId, String(query.projectId));
      filter.projectId = query.projectId;
    } else {
      const memberships = await memberRepository.findByUser(userId);
      const wsIds = memberships.map((m) => m.workspaceId.toString());
      const projects = wsIds.length ? await projectRepository.findByWorkspaces(wsIds) : [];
      filter.projectId = { $in: projects.map((p) => p._id) };
    }
    if (query.boardId) filter.boardId = query.boardId;
    if (query.sprintId === "null") filter.sprintId = null;
    else if (query.sprintId) filter.sprintId = query.sprintId;
    if (query.parentId) filter.parentId = query.parentId;
    if (query.labelId) filter.labels = query.labelId;
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.type) filter.type = query.type;
    if (query.assigneeId) filter.assigneeId = query.assigneeId;
    if (query.overdue === "true") {
      filter.dueDate = { $lt: new Date() };
      if (!query.status) filter.status = { $ne: "done" };
    }
    if (query.search) {
      const pattern = new RegExp(escapeRegExp(String(query.search)), "i");
      filter.$or = [{ title: pattern }, { issueKey: pattern }];
    }

    const [total, docs] = await Promise.all([
      Issue.countDocuments(filter),
      Issue.find(filter)
        .sort({ position: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("assigneeId")
        .populate("reporterId")
        .populate("labels"),
    ]);
    return { items: docs.map(withRelations), ...paginationMeta(total, page, limit) };
  },

  async create(userId: string, input: Record<string, any>) {
    const project = await getProjectForUser(userId, String(input.projectId));
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (input.boardId) {
      const board = await Board.findById(input.boardId);
      if (!board || board.projectId.toString() !== project._id.toString()) {
        throw ApiError.badRequest("Board does not belong to this project");
      }
    }
    if (input.parentId) {
      const parent = await Issue.findById(input.parentId);
      if (!parent || parent.projectId.toString() !== project._id.toString()) {
        throw ApiError.badRequest("Parent issue must belong to this project");
      }
      if (parent.type === "subtask") {
        throw ApiError.badRequest("A subtask cannot have subtasks");
      }
    }
    const labelIds = await resolveLabelIds(project._id.toString(), input.labelIds);

    // Concurrency-safe per-project counter -> PROJ-101 style keys.
    const updatedProject = await Project.findOneAndUpdate(
      { _id: project._id },
      { $inc: { counter: 1 } },
      { new: true },
    ).select("counter key");
    const issueKey = `${updatedProject?.key ?? project.key}-${updatedProject?.counter ?? 1}`;

    const status = input.status ?? "backlog";
    const position =
      input.position ?? (await nextPosition(project._id.toString(), status, input.boardId));
    const doc = await Issue.create({
      projectId: project._id,
      boardId: input.boardId || undefined,
      sprintId: input.sprintId || undefined,
      parentId: input.parentId || undefined,
      issueKey,
      title: input.title,
      description: input.description,
      type: input.type ?? "task",
      status,
      priority: input.priority ?? "medium",
      assigneeId: input.assigneeId || undefined,
      reporterId: userId,
      labels: labelIds,
      watchers: [userId],
      storyPoints: input.storyPoints ?? undefined,
      position,
      startDate: input.startDate || undefined,
      dueDate: input.dueDate || undefined,
    });
    await logActivity(doc._id.toString(), userId, "created", `created this issue`);
    if (doc.assigneeId && doc.assigneeId.toString() !== userId) {
      await notify(
        doc.assigneeId.toString(),
        "issue_assigned",
        "New issue assigned to you",
        `${issueKey}: ${doc.title}`,
        `/issues/${doc._id}`,
      );
    }
    const dto = await populateIssue(doc);
    emitIssueEvent("issue:created", { issue: dto }, project);
    return dto;
  },

  async getById(userId: string, id: string) {
    const { issue } = await getIssueForUser(userId, id);
    return populateIssue(issue);
  },

  async update(userId: string, id: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());

    const oldAssignee = issue.assigneeId?.toString();
    const oldStatus = issue.status;
    const tracked: Array<{ key: string; label: string }> = [
      { key: "title", label: "title" },
      { key: "type", label: "type" },
      { key: "status", label: "status" },
      { key: "priority", label: "priority" },
      { key: "assigneeId", label: "assignee" },
      { key: "sprintId", label: "sprint" },
      { key: "storyPoints", label: "story points" },
      { key: "parentId", label: "parent issue" },
    ];
    const oldValues: Record<string, string> = {};
    for (const { key } of tracked) {
      const raw = (issue as any)[key];
      oldValues[key] = displayValue(raw?.toString ? raw.toString() : raw);
    }
    const oldLabelCount = issue.labels?.length ?? 0;

    if (input.parentId) {
      const parent = await Issue.findById(input.parentId);
      if (!parent || parent.projectId.toString() !== project._id.toString()) {
        throw ApiError.badRequest("Parent issue must belong to this project");
      }
      if (parent._id.toString() === id) {
        throw ApiError.badRequest("An issue cannot be its own parent");
      }
    }

    const fields = [
      "title",
      "description",
      "type",
      "status",
      "priority",
      "assigneeId",
      "sprintId",
      "boardId",
      "parentId",
      "storyPoints",
      "startDate",
      "dueDate",
      "position",
    ];
    for (const key of fields) {
      if (key in input) {
        const v = input[key];
        (issue as any)[key] = v === "" ? undefined : v;
      }
    }
    if ("labelIds" in input) {
      issue.labels = (await resolveLabelIds(project._id.toString(), input.labelIds)) as any;
    }
    await issue.save();

    for (const { key, label } of tracked) {
      if (!(key in input)) continue;
      const raw = (issue as any)[key];
      const newValue = displayValue(raw?.toString ? raw.toString() : raw);
      if (newValue !== oldValues[key]) {
        await logActivity(
          id,
          userId,
          "updated",
          `changed ${label} from ${oldValues[key]} to ${newValue}`,
          key,
          oldValues[key],
          newValue,
        );
      }
    }
    if ("labelIds" in input && issue.labels.length !== oldLabelCount) {
      await logActivity(
        id,
        userId,
        "updated",
        `updated labels (${oldLabelCount} → ${issue.labels.length})`,
        "labels",
        String(oldLabelCount),
        String(issue.labels.length),
      );
    }

    const newAssignee = issue.assigneeId?.toString();
    if (newAssignee && newAssignee !== oldAssignee && newAssignee !== userId) {
      await notify(
        newAssignee,
        "issue_assigned",
        "An issue was assigned to you",
        `${issue.issueKey ?? ""}: ${issue.title}`,
        `/issues/${issue._id}`,
      );
    } else if (issue.status !== oldStatus && newAssignee && newAssignee !== userId) {
      await notify(
        newAssignee,
        "issue_status_changed",
        "Issue status changed",
        `"${issue.title}" is now ${issue.status}`,
        `/issues/${issue._id}`,
      );
    }
    const dto = await populateIssue(issue);
    emitIssueEvent("issue:updated", { issue: dto }, project);
    return dto;
  },

  async remove(userId: string, id: string) {
    const { issue, project } = await getIssueForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const subtasks = await Issue.find({ parentId: id }).select("_id");
    await deleteIssuesCascade([issue._id, ...subtasks.map((s) => s._id)]);
    emitIssueEvent("issue:deleted", { issueId: id, projectId: project._id.toString() }, project);
    return { id };
  },

  /** Sets status/position; orderedIds (target column order) renumbers that column server-side. */
  async move(userId: string, id: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const oldStatus = issue.status;
    if (input.status !== undefined) issue.status = input.status;
    if (input.boardId !== undefined) issue.boardId = input.boardId || undefined;
    if (input.sprintId !== undefined) issue.sprintId = input.sprintId || undefined;
    if (input.position !== undefined) issue.position = input.position;
    await issue.save();

    if (Array.isArray(input.orderedIds) && input.orderedIds.length > 0) {
      await Issue.bulkWrite(
        input.orderedIds.map((orderedId: string, index: number) => ({
          updateOne: {
            filter: { _id: orderedId, projectId: project._id },
            update: { $set: { position: index } },
          },
        })),
      );
    }

    if (issue.status !== oldStatus) {
      await logActivity(
        id,
        userId,
        "updated",
        `moved this issue from ${oldStatus} to ${issue.status}`,
        "status",
        oldStatus,
        issue.status,
      );
      const assignee = issue.assigneeId?.toString();
      if (assignee && assignee !== userId) {
        await notify(
          assignee,
          "issue_status_changed",
          "Issue moved",
          `"${issue.title}" is now ${issue.status}`,
          `/issues/${issue._id}`,
        );
      }
    }
    const dto = await populateIssue(issue);
    emitIssueEvent("issue:moved", { issue: dto }, project);
    return dto;
  },

  async watch(userId: string, id: string) {
    const { issue, project } = await getIssueForUser(userId, id);
    await Issue.findByIdAndUpdate(id, { $addToSet: { watchers: userId } });
    await logActivity(id, userId, "watch", "started watching this issue");
    const dto = await populateIssue(await Issue.findById(issue._id));
    emitIssueEvent("issue:updated", { issue: dto }, project);
    return dto;
  },

  async unwatch(userId: string, id: string) {
    const { issue, project } = await getIssueForUser(userId, id);
    await Issue.findByIdAndUpdate(id, { $pull: { watchers: userId } });
    await logActivity(id, userId, "watch", "stopped watching this issue");
    const dto = await populateIssue(await Issue.findById(issue._id));
    emitIssueEvent("issue:updated", { issue: dto }, project);
    return dto;
  },

  async listSubtasks(userId: string, issueId: string) {
    await getIssueForUser(userId, issueId);
    const docs = await Issue.find({ parentId: issueId })
      .sort({ position: 1, createdAt: 1 })
      .populate("assigneeId")
      .populate("reporterId")
      .populate("labels");
    return docs.map(withRelations);
  },

  async listActivity(userId: string, issueId: string) {
    await getIssueForUser(userId, issueId);
    const docs = await activityRepository.findByIssue(issueId);
    return docs.map((doc: any) => {
      const dto: any = activityToDTO(doc);
      const actor = doc?.actorId;
      if (actor && typeof actor === "object" && actor._id) {
        dto.actorId = actor._id.toString();
        dto.actor = userToDTO(actor);
      }
      return dto;
    });
  },

  async addAttachment(userId: string, issueId: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const buffer = Buffer.from(String(input.contentBase64), "base64");
    if (buffer.length > MAX_ATTACHMENT_BYTES) {
      throw ApiError.badRequest("Attachment exceeds the 5MB limit");
    }
    const mimeType = input.mimeType || "application/octet-stream";
    const allowedMime =
      mimeType.startsWith("image/") ||
      ["text/plain", "text/csv", "application/pdf", "application/zip", "application/json"].includes(
        mimeType,
      );
    if (!allowedMime) throw ApiError.badRequest("Unsupported file type");
    const doc = await Attachment.create({
      issueId: issue._id,
      fileName: input.fileName,
      fileUrl: `data:${mimeType};base64,${input.contentBase64}`,
      fileSize: buffer.length,
      mimeType,
      uploadedBy: userId,
    });
    await logActivity(issueId, userId, "attachment", `added attachment ${input.fileName}`);
    return attachmentToDTO(doc);
  },

  async listAttachments(userId: string, issueId: string) {
    await getIssueForUser(userId, issueId);
    const docs = await attachmentRepository.findByIssue(issueId);
    return docs.map(attachmentToDTO);
  },

  async removeAttachment(userId: string, issueId: string, attachmentId: string) {
    const { project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Attachment.findOne({ _id: attachmentId, issueId });
    if (!doc) throw ApiError.notFound("Attachment not found");
    const fileName = doc.fileName;
    await doc.deleteOne();
    await logActivity(issueId, userId, "attachment", `removed attachment ${fileName}`);
    return { id: attachmentId };
  },

  async createLink(userId: string, issueId: string, input: Record<string, any>) {
    const { issue, project } = await getIssueForUser(userId, issueId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const targetId = String(input.targetIssueId);
    if (targetId === issue._id.toString()) {
      throw ApiError.badRequest("An issue cannot link to itself");
    }
    const target = await Issue.findById(targetId);
    if (!target || target.projectId.toString() !== project._id.toString()) {
      throw ApiError.badRequest("Linked issue must belong to this project");
    }
    const type = input.type ?? "relates";
    if (await issueLinkRepository.findExact(issue._id.toString(), targetId, type)) {
      throw ApiError.conflict("This link already exists");
    }
    const doc = await IssueLink.create({
      sourceIssueId: issue._id,
      targetIssueId: target._id,
      type,
      createdBy: userId,
    });
    await logActivity(issueId, userId, "link", `linked ${target.issueKey ?? "issue"} (${type})`);
    return issueLinkToDTO(doc);
  },

  async listLinks(userId: string, issueId: string) {
    await getIssueForUser(userId, issueId);
    const docs = await issueLinkRepository.findForIssue(issueId);
    return docs.map(issueLinkToDTO);
  },

  async removeLink(userId: string, issueId: string, linkId: string) {
    await getIssueForUser(userId, issueId);
    const doc = await IssueLink.findOne({
      _id: linkId,
      $or: [{ sourceIssueId: issueId }, { targetIssueId: issueId }],
    });
    if (!doc) throw ApiError.notFound("Link not found");
    await doc.deleteOne();
    await logActivity(issueId, userId, "link", "removed an issue link");
    return { id: linkId };
  },
};
