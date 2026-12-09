import { createRepository } from "../../utils/baseRepository";
import { Invitation } from "./invitations.model";

export const invitationRepository = {
  ...createRepository(Invitation),
  findByWorkspace: (workspaceId: string) =>
    Invitation.find({ workspaceId }).sort({ createdAt: -1 }),
  findByTokenHash: (tokenHash: string) =>
    Invitation.findOne({ tokenHash }).select("+tokenHash"),
  findPending: (workspaceId: string, email: string) =>
    Invitation.findOne({ workspaceId, email: email.toLowerCase(), status: "pending" }),
};
