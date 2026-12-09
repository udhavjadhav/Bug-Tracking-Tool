/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertWorkspaceMember } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { uniqueSlug } from "../../utils/http";
import { workspaceToDTO } from "../../utils/mappers";
import { Board } from "../boards/boards.model";
import { Invitation } from "../invitations/invitations.model";
import { Comment, Issue } from "../issues/issues.model";
import { WorkspaceMember } from "../members/members.model";
import { memberRepository } from "../members/members.repository";
import { Project } from "../projects/projects.model";
import { ProjectMember } from "../projectMembers/projectMembers.model";
import { Sprint } from "../sprints/sprints.model";
import { Workspace } from "./workspaces.model";
import { workspaceRepository } from "./workspaces.repository";

export const workspacesService = {
  async listForUser(userId: string) {
    const memberships = await memberRepository.findByUser(userId);
    const ids = memberships.map((m) => m.workspaceId.toString());
    if (ids.length === 0) return [];
    const docs = await workspaceRepository.findByIds(ids);
    return docs.map(workspaceToDTO);
  },

  async create(userId: string, input: Record<string, any>) {
    const name = String(input.name);
    const slug = await uniqueSlug(name, async (s) => Boolean(await workspaceRepository.findBySlug(s)));
    const workspace = await Workspace.create({
      name,
      slug,
      description: input.description,
      ownerId: userId,
    });
    await memberRepository.create({ workspaceId: workspace._id, userId, role: "owner" } as any);
    return workspaceToDTO(workspace);
  },

  async getById(userId: string, id: string) {
    await assertWorkspaceMember(userId, id);
    const workspace = await workspaceRepository.findById(id);
    if (!workspace) throw ApiError.notFound("Workspace not found");
    return workspaceToDTO(workspace);
  },

  async update(userId: string, id: string, input: Record<string, any>) {
    await assertWorkspaceMember(userId, id, ["owner", "admin"]);
    const workspace = await workspaceRepository.findById(id);
    if (!workspace) throw ApiError.notFound("Workspace not found");
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) {
      data.name = input.name;
      data.slug = await uniqueSlug(String(input.name), async (s) =>
        Boolean(await Workspace.findOne({ slug: s, _id: { $ne: id } })),
      );
    }
    if (input.description !== undefined) data.description = input.description;
    const updated = await workspaceRepository.updateById(id, data);
    return workspaceToDTO(updated);
  },

  /** Owner-only hard delete with cascade to projects, boards, issues, members and invitations. */
  async remove(userId: string, id: string) {
    await assertWorkspaceMember(userId, id, ["owner"]);
    const workspace = await workspaceRepository.findById(id);
    if (!workspace) throw ApiError.notFound("Workspace not found");

    const projects = await Project.find({ workspaceId: id }).select("_id");
    const projectIds = projects.map((p) => p._id);
    if (projectIds.length > 0) {
      const issues = await Issue.find({ projectId: { $in: projectIds } }).select("_id");
      const issueIds = issues.map((i) => i._id);
      if (issueIds.length > 0) await Comment.deleteMany({ issueId: { $in: issueIds } });
      await Issue.deleteMany({ projectId: { $in: projectIds } });
      await Board.deleteMany({ projectId: { $in: projectIds } });
      await Sprint.deleteMany({ projectId: { $in: projectIds } });
      await ProjectMember.deleteMany({ projectId: { $in: projectIds } });
      await Project.deleteMany({ workspaceId: id });
    }
    await Invitation.deleteMany({ workspaceId: id });
    await WorkspaceMember.deleteMany({ workspaceId: id });
    await workspace.deleteOne();
    return { id };
  },
};
