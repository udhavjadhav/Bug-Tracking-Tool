import { WorkspaceMember } from "../modules/members/members.model";
import { Board } from "../modules/boards/boards.model";
import { Issue } from "../modules/issues/issues.model";
import { Project } from "../modules/projects/projects.model";
import { Sprint } from "../modules/sprints/sprints.model";
import { ApiError } from "./ApiError";

export async function getMembership(userId: string, workspaceId: string) {
  return WorkspaceMember.findOne({ workspaceId, userId });
}

export async function assertWorkspaceMember(userId: string, workspaceId: string, roles?: string[]) {
  const membership = await getMembership(userId, workspaceId);
  if (!membership) throw ApiError.forbidden("You are not a member of this workspace");
  if (roles && roles.length > 0 && !roles.includes(membership.role)) {
    throw ApiError.forbidden("Insufficient permissions for this action");
  }
  return membership;
}

/** Guests (and legacy viewers) are read-only at workspace level. */
export async function assertWorkspaceNotViewer(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceMember(userId, workspaceId);
  if (membership.role === "viewer" || membership.role === "guest") {
    throw ApiError.forbidden("Guests cannot perform this action");
  }
  return membership;
}

export async function getProjectForUser(userId: string, projectId: string) {
  const project = await Project.findById(projectId);
  if (!project) throw ApiError.notFound("Project not found");
  await assertWorkspaceMember(userId, project.workspaceId.toString());
  return project;
}

export async function getBoardForUser(userId: string, boardId: string) {
  const board = await Board.findById(boardId);
  if (!board) throw ApiError.notFound("Board not found");
  const project = await getProjectForUser(userId, board.projectId.toString());
  return { board, project };
}

export async function getSprintForUser(userId: string, sprintId: string) {
  const sprint = await Sprint.findById(sprintId);
  if (!sprint) throw ApiError.notFound("Sprint not found");
  const project = await getProjectForUser(userId, sprint.projectId.toString());
  return { sprint, project };
}

export async function getIssueForUser(userId: string, issueId: string) {
  const issue = await Issue.findById(issueId);
  if (!issue) throw ApiError.notFound("Issue not found");
  const project = await getProjectForUser(userId, issue.projectId.toString());
  return { issue, project };
}
