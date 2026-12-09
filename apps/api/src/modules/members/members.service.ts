/* eslint-disable @typescript-eslint/no-explicit-any */
import { MEMBER_ROLES } from "@frugal/shared-types";
import { assertWorkspaceMember } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { issueToDTO, memberToDTO, projectToDTO, userToDTO } from "../../utils/mappers";
import { Issue } from "../issues/issues.model";
import { Project } from "../projects/projects.model";
import { ProjectMember } from "../projectMembers/projectMembers.model";
import { userRepository } from "../users/users.repository";
import { Workspace } from "../workspaces/workspaces.model";
import { WorkspaceMember } from "./members.model";
import { memberRepository } from "./members.repository";

function withUser(member: any) {
  const dto: any = memberToDTO(member);
  const populated = member?.userId;
  if (populated && typeof populated === "object" && populated._id) {
    dto.userId = populated._id.toString();
    dto.user = userToDTO(populated);
  }
  return dto;
}

export const membersService = {
  async list(userId: string, workspaceId: string) {
    await assertWorkspaceMember(userId, workspaceId);
    const members = await memberRepository.findByWorkspace(workspaceId);
    return members.map(withUser);
  },

  async add(userId: string, workspaceId: string, input: Record<string, any>) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    let target: any = null;
    if (input.userId) target = await userRepository.findById(String(input.userId));
    else if (input.email) target = await userRepository.findByEmail(String(input.email));
    else throw ApiError.badRequest("Provide either userId or email");
    if (!target) throw ApiError.notFound("User not found");

    const existing = await memberRepository.findMembership(workspaceId, target._id.toString());
    if (existing) throw ApiError.conflict("User is already a member of this workspace");

    const role =
      input.role && (MEMBER_ROLES as readonly string[]).includes(input.role)
        ? input.role
        : "member";
    const member = await WorkspaceMember.create({ workspaceId, userId: target._id, role });
    const populated = await member.populate("userId");
    return withUser(populated);
  },

  async updateRole(
    userId: string,
    workspaceId: string,
    memberId: string,
    input: Record<string, any>,
  ) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    const member = await WorkspaceMember.findOne({ _id: memberId, workspaceId });
    if (!member) throw ApiError.notFound("Member not found");
    const workspace = await Workspace.findById(workspaceId);
    if (
      workspace &&
      member.userId.toString() === workspace.ownerId.toString() &&
      input.role !== "owner"
    ) {
      throw ApiError.forbidden("Cannot change the workspace owner role");
    }
    member.role = input.role;
    await member.save();
    return withUser(await member.populate("userId"));
  },

  async remove(userId: string, workspaceId: string, memberId: string) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    const member = await WorkspaceMember.findOne({ _id: memberId, workspaceId });
    if (!member) throw ApiError.notFound("Member not found");
    if (member.userId.toString() === userId) {
      throw ApiError.badRequest("You cannot remove yourself from the workspace");
    }
    if (member.role === "owner") throw ApiError.forbidden("Cannot remove the workspace owner");
    await member.deleteOne();
    return { id: memberId };
  },

  async getProfile(userId: string, workspaceId: string, targetUserId: string) {
    await assertWorkspaceMember(userId, workspaceId);
    const member = await WorkspaceMember.findOne({ workspaceId, userId: targetUserId }).populate(
      "userId",
    );
    if (!member) throw ApiError.notFound("Member not found");
    const projects = await Project.find({ workspaceId }).select("_id");
    const projectIds = projects.map((p) => p._id);
    const [assignedIssues, projectMembers] = await Promise.all([
      Issue.find({
        projectId: { $in: projectIds },
        assigneeId: targetUserId,
        status: { $ne: "done" },
      })
        .sort({ dueDate: 1, createdAt: -1 })
        .limit(20)
        .populate("labels"),
      ProjectMember.find({ projectId: { $in: projectIds }, userId: targetUserId }).populate(
        "projectId",
      ),
    ]);
    return {
      member: withUser(member),
      assignedIssues: assignedIssues.map((issue: any) => issueToDTO(issue)),
      projectAssignments: projectMembers.map((pm: any) => ({
        project: projectToDTO(pm.projectId),
        role: pm.role,
      })),
    };
  },
};
