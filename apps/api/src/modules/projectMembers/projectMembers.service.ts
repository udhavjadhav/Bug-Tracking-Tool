/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertWorkspaceMember, getProjectForUser } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { projectMemberToDTO, userToDTO } from "../../utils/mappers";
import { ProjectMember } from "./projectMembers.model";
import { projectMemberRepository } from "./projectMembers.repository";

function withUser(member: any) {
  const dto: any = projectMemberToDTO(member);
  const populated = member?.userId;
  if (populated && typeof populated === "object" && populated._id) {
    dto.userId = populated._id.toString();
    dto.user = userToDTO(populated);
  }
  return dto;
}

/** Project managers: workspace owner/admin, the project owner, or a project lead. */
async function assertProjectManager(userId: string, projectId: string) {
  const project = await getProjectForUser(userId, projectId);
  const membership = await assertWorkspaceMember(userId, project.workspaceId.toString());
  if (membership.role === "owner" || membership.role === "admin") return project;
  if (project.ownerId.toString() === userId) return project;
  const lead = await projectMemberRepository.findMembership(projectId, userId);
  if (lead?.role === "lead") return project;
  throw ApiError.forbidden("Only project owners, leads or workspace admins can manage project members");
}

export const projectMembersService = {
  async list(userId: string, projectId: string) {
    await getProjectForUser(userId, projectId);
    const docs = await projectMemberRepository.findByProject(projectId);
    return docs.map(withUser);
  },

  async add(userId: string, projectId: string, input: Record<string, any>) {
    const project = await assertProjectManager(userId, projectId);
    const targetUserId = String(input.userId);
    await assertWorkspaceMember(targetUserId, project.workspaceId.toString());
    if (await projectMemberRepository.findMembership(projectId, targetUserId)) {
      throw ApiError.conflict("User is already a member of this project");
    }
    const doc = await ProjectMember.create({
      projectId: project._id,
      userId: targetUserId,
      role: input.role ?? "member",
    });
    return withUser(await doc.populate("userId"));
  },

  async updateRole(userId: string, projectId: string, memberId: string, input: Record<string, any>) {
    const project = await assertProjectManager(userId, projectId);
    const member = await ProjectMember.findOne({ _id: memberId, projectId });
    if (!member) throw ApiError.notFound("Project member not found");
    if (member.userId.toString() === project.ownerId.toString()) {
      throw ApiError.forbidden("Cannot change the project owner's role");
    }
    member.role = input.role;
    await member.save();
    if (input.role === "lead") {
      project.leadId = member.userId as any;
      await project.save();
    }
    return withUser(await member.populate("userId"));
  },

  async remove(userId: string, projectId: string, memberId: string) {
    const project = await assertProjectManager(userId, projectId);
    const member = await ProjectMember.findOne({ _id: memberId, projectId });
    if (!member) throw ApiError.notFound("Project member not found");
    if (member.userId.toString() === project.ownerId.toString()) {
      throw ApiError.forbidden("Cannot remove the project owner");
    }
    const removedUserId = member.userId.toString();
    await member.deleteOne();
    if (project.leadId?.toString() === removedUserId) {
      project.leadId = undefined;
      await project.save();
    }
    return { id: memberId };
  },
};
