/* eslint-disable @typescript-eslint/no-explicit-any */
import { env } from "../../config/env";
import { assertWorkspaceMember } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { invitationToDTO, memberToDTO, userToDTO } from "../../utils/mappers";
import { notify } from "../../utils/notify";
import { hashToken, randomToken } from "../../utils/token";
import { WorkspaceMember } from "../members/members.model";
import { userRepository } from "../users/users.repository";
import { Workspace } from "../workspaces/workspaces.model";
import { Invitation } from "./invitations.model";
import { invitationRepository } from "./invitations.repository";

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function findValidInvitation(token: string) {
  const invitation = await invitationRepository.findByTokenHash(hashToken(token));
  if (!invitation) throw ApiError.notFound("Invitation not found");
  if (invitation.status === "pending" && invitation.expiresAt.getTime() < Date.now()) {
    invitation.status = "expired";
    await invitation.save();
  }
  return invitation;
}

export const invitationsService = {
  async create(userId: string, workspaceId: string, input: Record<string, any>) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    const email = String(input.email).toLowerCase();
    const role = input.role && input.role !== "owner" ? input.role : "member";

    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      const membership = await WorkspaceMember.findOne({ workspaceId, userId: existingUser._id });
      if (membership) throw ApiError.conflict("User is already a member of this workspace");
    }
    if (await invitationRepository.findPending(workspaceId, email)) {
      throw ApiError.conflict("A pending invitation already exists for this email");
    }

    const token = randomToken();
    const doc = await Invitation.create({
      workspaceId,
      email,
      role,
      invitedBy: userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    });
    console.log(`[invitations] Invite link for ${email}: ${env.CLIENT_URL}/invite/${token}`);
    const dto = invitationToDTO(doc) as unknown as Record<string, unknown>;
    return env.NODE_ENV === "production" ? dto : { ...dto, devToken: token };
  },

  async list(userId: string, workspaceId: string) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    const docs = await invitationRepository.findByWorkspace(workspaceId);
    const now = Date.now();
    const results = [];
    for (const doc of docs) {
      if (doc.status === "pending" && doc.expiresAt.getTime() < now) {
        doc.status = "expired";
        await doc.save();
      }
      results.push(invitationToDTO(doc));
    }
    return results;
  },

  async cancel(userId: string, workspaceId: string, invitationId: string) {
    await assertWorkspaceMember(userId, workspaceId, ["owner", "admin"]);
    const doc = await Invitation.findOne({ _id: invitationId, workspaceId });
    if (!doc) throw ApiError.notFound("Invitation not found");
    if (doc.status !== "pending") throw ApiError.badRequest("Only pending invitations can be canceled");
    await doc.deleteOne();
    return { id: invitationId };
  },

  async getByToken(token: string) {
    const invitation = await findValidInvitation(token);
    const workspace = await Workspace.findById(invitation.workspaceId).select("name");
    return {
      invitation: invitationToDTO(invitation),
      workspaceName: workspace?.name ?? "Workspace",
    };
  },

  async accept(userId: string, token: string) {
    const invitation = await findValidInvitation(token);
    if (invitation.status !== "pending") {
      throw ApiError.badRequest(`Invitation is ${invitation.status}`);
    }
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound("User not found");

    let membership = await WorkspaceMember.findOne({
      workspaceId: invitation.workspaceId,
      userId: user._id,
    });
    if (!membership) {
      const role = invitation.role === "owner" ? "admin" : invitation.role;
      membership = await WorkspaceMember.create({
        workspaceId: invitation.workspaceId,
        userId: user._id,
        role,
      });
    }
    invitation.status = "accepted";
    await invitation.save();

    const workspace = await Workspace.findById(invitation.workspaceId).select("name");
    await notify(
      userId,
      "workspace_invited",
      "Invitation accepted",
      `You joined ${workspace?.name ?? "a workspace"}`,
      "/",
    );

    const populated = await membership.populate("userId");
    const dto: any = memberToDTO(populated);
    const populatedUser = (populated as any)?.userId;
    if (populatedUser && typeof populatedUser === "object" && populatedUser._id) {
      dto.userId = populatedUser._id.toString();
      dto.user = userToDTO(populatedUser);
    }
    return dto;
  },

  async reject(token: string) {
    const invitation = await findValidInvitation(token);
    if (invitation.status !== "pending") {
      throw ApiError.badRequest(`Invitation is ${invitation.status}`);
    }
    invitation.status = "rejected";
    await invitation.save();
    return { rejected: true };
  },
};
