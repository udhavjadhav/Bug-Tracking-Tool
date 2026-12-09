import { createRepository } from "../../utils/baseRepository";
import { ProjectMember } from "./projectMembers.model";

export const projectMemberRepository = {
  ...createRepository(ProjectMember),
  findByProject: (projectId: string) =>
    ProjectMember.find({ projectId }).populate("userId"),
  findMembership: (projectId: string, userId: string) =>
    ProjectMember.findOne({ projectId, userId }),
  findByUser: (userId: string) => ProjectMember.find({ userId }),
};
