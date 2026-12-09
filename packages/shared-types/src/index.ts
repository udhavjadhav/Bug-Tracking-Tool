export type ID = string;

export interface User {
  id: ID;
  name: string;
  email: string;
  avatarUrl?: string | null;
  emailVerifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MemberRole = "owner" | "admin" | "member" | "guest" | "viewer";
export const MEMBER_ROLES: MemberRole[] = ["owner", "admin", "member", "guest", "viewer"];

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  description?: string | null;
  ownerId: ID;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: ID;
  workspaceId: ID;
  userId: ID;
  role: MemberRole;
  user?: User;
  createdAt: string;
  updatedAt: string;
}

export type InvitationStatus = "pending" | "accepted" | "rejected" | "expired";

export interface Invitation {
  id: ID;
  workspaceId: ID;
  email: string;
  role: MemberRole;
  invitedBy: ID;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = "active" | "archived" | "completed";

export interface Project {
  id: ID;
  workspaceId: ID;
  name: string;
  key: string;
  description?: string | null;
  status: ProjectStatus;
  ownerId: ID;
  leadId?: ID | null;
  startDate?: string | null;
  endDate?: string | null;
  counter?: number;
  createdAt: string;
  updatedAt: string;
}

export type ProjectMemberRole = "lead" | "member" | "viewer";
export const PROJECT_MEMBER_ROLES: ProjectMemberRole[] = ["lead", "member", "viewer"];

export interface ProjectMember {
  id: ID;
  projectId: ID;
  userId: ID;
  role: ProjectMemberRole;
  user?: User;
  createdAt: string;
  updatedAt: string;
}

export type IssueStatus = "backlog" | "todo" | "in-progress" | "in-review" | "done";
export const ISSUE_STATUSES: IssueStatus[] = [
  "backlog",
  "todo",
  "in-progress",
  "in-review",
  "done",
];
export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  backlog: "Backlog",
  todo: "To Do",
  "in-progress": "In Progress",
  "in-review": "In Review",
  done: "Done",
};

export type IssuePriority = "lowest" | "low" | "medium" | "high" | "highest";
export const ISSUE_PRIORITIES: IssuePriority[] = ["lowest", "low", "medium", "high", "highest"];
export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  lowest: "Lowest",
  low: "Low",
  medium: "Medium",
  high: "High",
  highest: "Highest",
};

export type IssueType = "task" | "bug" | "story" | "epic" | "subtask";
export const ISSUE_TYPES: IssueType[] = ["task", "bug", "story", "epic", "subtask"];

export interface BoardColumn {
  id: string;
  title: string;
  status: IssueStatus;
  position: number;
}

export interface Board {
  id: ID;
  projectId: ID;
  name: string;
  columns: BoardColumn[];
  createdAt: string;
  updatedAt: string;
}

export interface IssueLabel {
  id: ID;
  name: string;
  color: string;
}

export type Label = IssueLabel;

export interface Issue {
  id: ID;
  projectId: ID;
  boardId?: ID | null;
  sprintId?: ID | null;
  parentId?: ID | null;
  issueKey: string;
  title: string;
  description?: string | null;
  type: IssueType;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeId?: ID | null;
  assignee?: User | null;
  reporterId: ID;
  reporter?: User | null;
  labels: IssueLabel[];
  watchers: ID[];
  storyPoints?: number | null;
  startDate?: string | null;
  dueDate?: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: ID;
  issueId: ID;
  fileName: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  uploadedBy: ID;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: ID;
  issueId: ID;
  actorId: ID;
  actor?: User;
  type: string;
  field?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  message: string;
  createdAt: string;
  updatedAt: string;
}

export type IssueLinkType = "relates" | "blocks" | "blocked-by" | "duplicates";
export const ISSUE_LINK_TYPES: IssueLinkType[] = ["relates", "blocks", "blocked-by", "duplicates"];

export interface IssueLink {
  id: ID;
  sourceIssueId: ID;
  targetIssueId: ID;
  type: IssueLinkType;
  createdBy: ID;
  createdAt: string;
  updatedAt: string;
}

export type SprintStatus = "planned" | "active" | "completed";

export interface Sprint {
  id: ID;
  projectId: ID;
  name: string;
  goal?: string | null;
  status: SprintStatus;
  startDate?: string | null;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: ID;
  issueId: ID;
  authorId: ID;
  body: string;
  author?: User;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | "issue_assigned"
  | "issue_commented"
  | "issue_status_changed"
  | "workspace_invited"
  | "mention"
  | "system";

export interface AppNotification {
  id: ID;
  userId: ID;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  userId: ID;
  emailNotifications: boolean;
  pushNotifications: boolean;
  weeklyDigest: boolean;
  theme: "light" | "dark" | "system";
}

export interface AuthResponse {
  accessToken: string;
  refreshToken?: string;
  user: User;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  errors?: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OverviewReport {
  totalIssues: number;
  openIssues: number;
  doneIssues: number;
  overdueIssues: number;
  myOpenIssues: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  recentIssues: Issue[];
}

export interface SprintBurndownPoint {
  date: string;
  remainingIssues: number;
  remainingPoints: number;
}

export interface SprintReport {
  sprint: Sprint;
  totalIssues: number;
  completedIssues: number;
  incompleteIssues: number;
  totalPoints: number;
  completedPoints: number;
  velocity: number;
  byStatus: Record<string, number>;
  burndown: SprintBurndownPoint[];
}

export interface ProjectAssignment {
  project: Project;
  role: ProjectMemberRole;
}

export interface MemberProfile {
  member: WorkspaceMember;
  assignedIssues: Issue[];
  projectAssignments: ProjectAssignment[];
}

export interface HealthStatus {
  status: string;
  db: "connected" | "disconnected";
  uptime: number;
  timestamp: string;
}
