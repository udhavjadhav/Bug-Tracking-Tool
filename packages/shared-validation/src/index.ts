import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(1),
  email: z.string().email().optional(),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({});
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  refreshToken: z.string().min(1).optional(),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  avatarUrl: z.union([z.string().url(), z.literal("")]).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().optional(),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = createWorkspaceSchema.partial();
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;

export const addMemberSchema = z
  .object({
    email: z.string().email().optional(),
    userId: z.string().min(1).optional(),
    role: z.enum(["owner", "admin", "member", "guest", "viewer"]).default("member"),
  })
  .refine((data) => Boolean(data.email || data.userId), {
    message: "Either email or userId is required",
    path: ["email"],
  });
export type AddMemberInput = z.infer<typeof addMemberSchema>;

export const updateMemberRoleSchema = z.object({
  role: z.enum(["owner", "admin", "member", "guest", "viewer"]),
});
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;

export const createInvitationSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member", "guest", "viewer"]).default("member"),
});
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;

export const acceptInvitationSchema = z.object({
  token: z.string().min(1),
});
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

export const rejectInvitationSchema = z.object({
  token: z.string().min(1),
});
export type RejectInvitationInput = z.infer<typeof rejectInvitationSchema>;

export const createProjectSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(2),
  key: z
    .string()
    .min(2)
    .max(10)
    .transform((value) => value.toUpperCase()),
  description: z.string().optional(),
  leadId: z.string().min(1).optional(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  status: z.enum(["active", "archived", "completed"]).optional(),
  leadId: z.string().min(1).optional(),
  ownerId: z.string().min(1).optional(),
  startDate: z.string().min(1).nullable().optional(),
  endDate: z.string().min(1).nullable().optional(),
});
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const createProjectMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["lead", "member", "viewer"]).default("member"),
});
export type CreateProjectMemberInput = z.infer<typeof createProjectMemberSchema>;

export const updateProjectMemberSchema = z.object({
  role: z.enum(["lead", "member", "viewer"]),
});
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberSchema>;

export const createBoardSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(1),
  columns: z
    .array(
      z.object({
        title: z.string().min(1),
        status: z.enum(["backlog", "todo", "in-progress", "in-review", "done"]),
        position: z.number(),
      }),
    )
    .optional(),
});
export type CreateBoardInput = z.infer<typeof createBoardSchema>;

export const createColumnSchema = z.object({
  title: z.string().min(1).max(40),
  status: z.enum(["backlog", "todo", "in-progress", "in-review", "done"]),
});
export type CreateColumnInput = z.infer<typeof createColumnSchema>;

export const updateColumnSchema = z.object({
  title: z.string().min(1).max(40).optional(),
  status: z.enum(["backlog", "todo", "in-progress", "in-review", "done"]).optional(),
});
export type UpdateColumnInput = z.infer<typeof updateColumnSchema>;

export const reorderColumnsSchema = z.object({
  columnIds: z.array(z.string().min(1)).min(1),
});
export type ReorderColumnsInput = z.infer<typeof reorderColumnsSchema>;

export const createLabelSchema = z.object({
  name: z.string().min(1).max(30),
  color: z.string().min(1).max(30).optional(),
});
export type CreateLabelInput = z.infer<typeof createLabelSchema>;

export const createIssueSchema = z.object({
  projectId: z.string().min(1),
  boardId: z.string().min(1).optional(),
  sprintId: z.string().min(1).nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(["task", "bug", "story", "epic", "subtask"]).default("task"),
  status: z.enum(["backlog", "todo", "in-progress", "in-review", "done"]).default("todo"),
  priority: z.enum(["lowest", "low", "medium", "high", "highest"]).default("medium"),
  assigneeId: z.string().min(1).nullable().optional(),
  labelIds: z.array(z.string()).default([]),
  storyPoints: z.number().int().min(0).max(100).nullable().optional(),
  startDate: z.string().min(1).nullable().optional(),
  dueDate: z.string().min(1).nullable().optional(),
});
export type CreateIssueInput = z.infer<typeof createIssueSchema>;

export const updateIssueSchema = createIssueSchema.omit({ projectId: true }).partial();
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;

export const moveIssueSchema = z.object({
  status: z.enum(["backlog", "todo", "in-progress", "in-review", "done"]),
  position: z.number().optional(),
  boardId: z.string().min(1).optional(),
  sprintId: z.string().min(1).nullable().optional(),
  orderedIds: z.array(z.string().min(1)).optional(),
});
export type MoveIssueInput = z.infer<typeof moveIssueSchema>;

export const createAttachmentSchema = z.object({
  fileName: z.string().min(1).max(255),
  contentBase64: z.string().min(1),
  mimeType: z.string().max(100).optional(),
});
export type CreateAttachmentInput = z.infer<typeof createAttachmentSchema>;

export const createIssueLinkSchema = z.object({
  targetIssueId: z.string().min(1),
  type: z.enum(["relates", "blocks", "blocked-by", "duplicates"]).default("relates"),
});
export type CreateIssueLinkInput = z.infer<typeof createIssueLinkSchema>;

export const createSprintSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(1),
  goal: z.string().optional(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
});
export type CreateSprintInput = z.infer<typeof createSprintSchema>;

export const updateSprintSchema = z.object({
  name: z.string().min(1).optional(),
  goal: z.string().optional(),
  status: z.enum(["planned", "active", "completed"]).optional(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
});
export type UpdateSprintInput = z.infer<typeof updateSprintSchema>;

export const completeSprintSchema = z.object({
  moveIncompleteToBacklog: z.boolean().optional().default(true),
});
export type CompleteSprintInput = z.infer<typeof completeSprintSchema>;

export const createCommentSchema = z.object({
  body: z.string().min(1),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const updateSettingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  weeklyDigest: z.boolean().optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationInput = z.infer<typeof paginationSchema>;

export const searchSchema = z.object({
  q: z.string().optional(),
});
export type SearchInput = z.infer<typeof searchSchema>;
