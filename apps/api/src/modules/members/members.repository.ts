import { createRepository } from "../../utils/baseRepository";
import { WorkspaceMember } from "./members.model";

export const memberRepository = {
  ...createRepository(WorkspaceMember),
  findByWorkspace: (workspaceId: string) =>
    WorkspaceMember.find({ workspaceId }).populate("userId"),
  findMembership: (workspaceId: string, userId: string) =>
    WorkspaceMember.findOne({ workspaceId, userId }),
  findByUser: (userId: string) => WorkspaceMember.find({ userId }),
};
