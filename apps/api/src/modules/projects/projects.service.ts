/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  assertWorkspaceMember,
  assertWorkspaceNotViewer,
  getProjectForUser,
} from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { projectToDTO } from "../../utils/mappers";
import { Board } from "../boards/boards.model";
import { BoardColumn } from "../boards/boardColumns.model";
import { DEFAULT_COLUMNS } from "../boards/boards.service";
import { Comment, Issue } from "../issues/issues.model";
import { memberRepository } from "../members/members.repository";
import { ProjectMember } from "../projectMembers/projectMembers.model";
import { Sprint } from "../sprints/sprints.model";
import { projectRepository } from "./projects.repository";

function keyFrom(input: Record<string, any>): string {
  if (input.key) return String(input.key).toUpperCase();
  return (
    String(input.name ?? "PRJ")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 6)
      .toUpperCase() || "PRJ"
  );
}

export const projectsService = {
  async list(userId: string, workspaceId?: string) {
    if (workspaceId) {
      await assertWorkspaceMember(userId, workspaceId);
      const docs = await projectRepository.findByWorkspace(workspaceId);
      return docs.map(projectToDTO);
    }
    const memberships = await memberRepository.findByUser(userId);
    const ids = memberships.map((m) => m.workspaceId.toString());
    if (ids.length === 0) return [];
    const docs = await projectRepository.findByWorkspaces(ids);
    return docs.map(projectToDTO);
  },

  async create(userId: string, input: Record<string, any>) {
    const workspaceId = String(input.workspaceId);
    await assertWorkspaceNotViewer(userId, workspaceId);
    const key = keyFrom(input);
    if (await projectRepository.findByKey(workspaceId, key)) {
      throw ApiError.conflict(`Project key "${key}" already exists in this workspace`);
    }
    const leadId = input.leadId ? String(input.leadId) : userId;
    if (leadId !== userId) {
      const leadMembership = await memberRepository.findMembership(workspaceId, leadId);
      if (!leadMembership) throw ApiError.badRequest("Project lead must be a workspace member");
    }
    const doc = await projectRepository.create({
      workspaceId,
      name: input.name,
      key,
      description: input.description,
      status: input.status ?? "active",
      ownerId: userId,
      leadId,
      startDate: input.startDate || undefined,
      endDate: input.endDate || undefined,
    });
    await ProjectMember.create({ projectId: doc._id, userId, role: "lead" });
    if (leadId !== userId) {
      await ProjectMember.create({ projectId: doc._id, userId: leadId, role: "lead" });
    }
    // Every project starts with a default board so the Board view works immediately.
    const board = await Board.create({ projectId: doc._id, name: "Main Board" });
    await BoardColumn.insertMany(DEFAULT_COLUMNS.map((c) => ({ boardId: board._id, ...c })));
    return projectToDTO(doc);
  },

  async getById(userId: string, id: string) {
    return projectToDTO(await getProjectForUser(userId, id));
  },

  async update(userId: string, id: string, input: Record<string, any>) {
    const project = await getProjectForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const data: Record<string, unknown> = {};
    for (const key of ["name", "description", "status", "leadId", "ownerId"]) {
      if (key in input) data[key] = input[key];
    }
    for (const key of ["startDate", "endDate"]) {
      if (key in input) data[key] = input[key] || undefined;
    }
    if (input.key) data.key = String(input.key).toUpperCase();
    return projectToDTO(await projectRepository.updateById(id, data));
  },

  /** Hard delete (project owner or workspace owner/admin) with cascade. Archive via PATCH status. */
  async remove(userId: string, id: string) {
    const project = await getProjectForUser(userId, id);
    const membership = await assertWorkspaceMember(userId, project.workspaceId.toString());
    const isManager =
      membership.role === "owner" ||
      membership.role === "admin" ||
      project.ownerId.toString() === userId;
    if (!isManager) {
      throw ApiError.forbidden(
        "Only the project owner or workspace admins can delete this project",
      );
    }
    const issues = await Issue.find({ projectId: id }).select("_id");
    const issueIds = issues.map((i) => i._id);
    if (issueIds.length > 0) await Comment.deleteMany({ issueId: { $in: issueIds } });
    await Issue.deleteMany({ projectId: id });
    await Board.deleteMany({ projectId: id });
    await Sprint.deleteMany({ projectId: id });
    await ProjectMember.deleteMany({ projectId: id });
    await project.deleteOne();
    return { id };
  },
};
