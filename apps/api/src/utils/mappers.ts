import type {
  ActivityEntry,
  AppNotification,
  Attachment,
  Board,
  BoardColumn,
  Comment,
  Invitation,
  Issue,
  IssueLabel,
  IssueLink,
  Project,
  ProjectMember,
  Sprint,
  User,
  UserSettings,
  Workspace,
  WorkspaceMember,
} from "@frugal/shared-types";

/** Recursively: ObjectId -> string, Date -> ISO string, _id -> id, strip __v/passwordHash. */
export function normalize(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && (value as { _bsontype?: string })._bsontype === "ObjectId") {
    return String(value);
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value === "object") {
    const src = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(src)) {
      if (
        key === "_id" ||
        key === "__v" ||
        key === "passwordHash" ||
        key === "tokenHash" ||
        key === "passwordResetTokenHash" ||
        key === "emailVerificationTokenHash"
      )
        continue;
      out[key] = normalize(val);
    }
    if (src._id !== undefined && src._id !== null) out.id = String(src._id);
    return out;
  }
  return value;
}

/** Consistent approach for every model: toJSON/toObject transforms via `normalize`. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function applyToJSON(schema: any): void {
  const transform = (_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> =>
    normalize(ret) as Record<string, unknown>;
  schema.set("toJSON", { transform });
  schema.set("toObject", { transform });
}

export function toDTO(doc: unknown): Record<string, unknown> {
  const raw =
    doc !== null && typeof doc === "object" && "toObject" in (doc as Record<string, unknown>)
      ? (doc as { toObject: () => unknown }).toObject()
      : doc;
  return normalize(raw) as Record<string, unknown>;
}

export const userToDTO = (doc: unknown): User => toDTO(doc) as unknown as User;
export const workspaceToDTO = (doc: unknown): Workspace => toDTO(doc) as unknown as Workspace;
export const memberToDTO = (doc: unknown): WorkspaceMember =>
  toDTO(doc) as unknown as WorkspaceMember;
export const invitationToDTO = (doc: unknown): Invitation => toDTO(doc) as unknown as Invitation;
export const projectToDTO = (doc: unknown): Project => toDTO(doc) as unknown as Project;
export const projectMemberToDTO = (doc: unknown): ProjectMember =>
  toDTO(doc) as unknown as ProjectMember;
export const boardToDTO = (doc: unknown): Board => toDTO(doc) as unknown as Board;
export const columnToDTO = (doc: unknown): BoardColumn => toDTO(doc) as unknown as BoardColumn;
export const issueToDTO = (doc: unknown): Issue => toDTO(doc) as unknown as Issue;
export const sprintToDTO = (doc: unknown): Sprint => toDTO(doc) as unknown as Sprint;
export const commentToDTO = (doc: unknown): Comment => toDTO(doc) as unknown as Comment;
export const notificationToDTO = (doc: unknown): AppNotification =>
  toDTO(doc) as unknown as AppNotification;
export const settingsToDTO = (doc: unknown): UserSettings => toDTO(doc) as unknown as UserSettings;
export const labelToDTO = (doc: unknown): IssueLabel => toDTO(doc) as unknown as IssueLabel;
export const attachmentToDTO = (doc: unknown): Attachment => toDTO(doc) as unknown as Attachment;
export const activityToDTO = (doc: unknown): ActivityEntry =>
  toDTO(doc) as unknown as ActivityEntry;
export const issueLinkToDTO = (doc: unknown): IssueLink => toDTO(doc) as unknown as IssueLink;
