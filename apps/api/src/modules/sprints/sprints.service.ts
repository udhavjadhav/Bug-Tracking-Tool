/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SprintReport } from "@frugal/shared-types";
import { emitToProject, emitToWorkspace } from "../../config/socket";
import { assertWorkspaceNotViewer, getProjectForUser, getSprintForUser } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { sprintToDTO } from "../../utils/mappers";
import { notifyMany } from "../../utils/notify";
import { Activity } from "../issues/activity.model";
import { Issue } from "../issues/issues.model";
import { memberRepository } from "../members/members.repository";
import { projectRepository } from "../projects/projects.repository";
import { Sprint } from "./sprints.model";
import { sprintRepository } from "./sprints.repository";

function emitSprintUpdated(sprint: any, workspaceId: string, projectId: string) {
  const payload = { sprint: sprintToDTO(sprint) };
  emitToWorkspace(workspaceId, "sprint:updated", payload);
  emitToProject(projectId, "sprint:updated", payload);
}

async function notifyWorkspaceMembers(
  workspaceId: string,
  title: string,
  body: string,
  link: string,
) {
  const members = await memberRepository.findByWorkspace(workspaceId);
  const userIds = members.map((m: any) => {
    const populated = m.userId;
    return populated && typeof populated === "object" && populated._id
      ? populated._id.toString()
      : populated.toString();
  });
  await notifyMany(userIds, "system", title, body, link);
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export const sprintsService = {
  async list(userId: string, projectId?: string) {
    if (projectId) {
      await getProjectForUser(userId, projectId);
      return (await sprintRepository.findByProject(projectId)).map(sprintToDTO);
    }
    const memberships = await memberRepository.findByUser(userId);
    const wsIds = memberships.map((m) => m.workspaceId.toString());
    const projects = wsIds.length ? await projectRepository.findByWorkspaces(wsIds) : [];
    const ids = projects.map((p) => p._id);
    return (await Sprint.find({ projectId: { $in: ids } })).map(sprintToDTO);
  },

  async create(userId: string, input: Record<string, any>) {
    const project = await getProjectForUser(userId, String(input.projectId));
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Sprint.create({
      projectId: project._id,
      name: input.name,
      goal: input.goal,
      status: "planned",
      startDate: input.startDate,
      endDate: input.endDate,
    });
    emitSprintUpdated(doc, project.workspaceId.toString(), project._id.toString());
    return sprintToDTO(doc);
  },

  async getById(userId: string, id: string) {
    const { sprint } = await getSprintForUser(userId, id);
    return sprintToDTO(sprint);
  },

  async update(userId: string, id: string, input: Record<string, any>) {
    const { sprint, project } = await getSprintForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (sprint.status === "completed") {
      throw ApiError.badRequest("Completed sprints cannot be edited");
    }
    for (const key of ["name", "goal", "startDate", "endDate"]) {
      if (key in input) (sprint as any)[key] = input[key] || undefined;
    }
    await sprint.save();
    emitSprintUpdated(sprint, project.workspaceId.toString(), project._id.toString());
    return sprintToDTO(sprint);
  },

  async remove(userId: string, id: string) {
    const { sprint, project } = await getSprintForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (sprint.status === "active") {
      throw ApiError.badRequest("An active sprint cannot be deleted — complete it first");
    }
    const dto = sprintToDTO(sprint);
    await Issue.updateMany({ sprintId: sprint._id }, { $unset: { sprintId: "" } });
    await sprint.deleteOne();
    emitToWorkspace(project.workspaceId.toString(), "sprint:updated", { sprint: dto });
    emitToProject(project._id.toString(), "sprint:updated", { sprint: dto });
    return { id };
  },

  async start(userId: string, id: string) {
    const { sprint, project } = await getSprintForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (sprint.status !== "planned") {
      throw ApiError.badRequest(
        `Only planned sprints can be started (current status: ${sprint.status})`,
      );
    }
    const active = await Sprint.findOne({ projectId: project._id, status: "active" });
    if (active) {
      throw ApiError.badRequest("Another sprint is already active for this project");
    }
    sprint.status = "active";
    await sprint.save();
    await notifyWorkspaceMembers(
      project.workspaceId.toString(),
      "Sprint started",
      `Sprint "${sprint.name}" is now active`,
      "/sprints",
    );
    emitSprintUpdated(sprint, project.workspaceId.toString(), project._id.toString());
    return sprintToDTO(sprint);
  },

  async complete(userId: string, id: string, moveIncompleteToBacklog = true) {
    const { sprint, project } = await getSprintForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (sprint.status !== "active") {
      throw ApiError.badRequest(
        `Only active sprints can be completed (current status: ${sprint.status})`,
      );
    }
    sprint.status = "completed";
    await sprint.save();
    if (moveIncompleteToBacklog) {
      await Issue.updateMany(
        { sprintId: sprint._id, status: { $ne: "done" } },
        { $unset: { sprintId: "" } },
      );
    }
    await notifyWorkspaceMembers(
      project.workspaceId.toString(),
      "Sprint completed",
      `Sprint "${sprint.name}" has been completed`,
      "/reports",
    );
    emitSprintUpdated(sprint, project.workspaceId.toString(), project._id.toString());
    return sprintToDTO(sprint);
  },

  async report(userId: string, sprintId: string): Promise<SprintReport> {
    const { sprint } = await getSprintForUser(userId, sprintId);
    const issues = await Issue.find({ sprintId: sprint._id });
    const totalIssues = issues.length;
    const completedIssues = issues.filter((i) => i.status === "done").length;
    const totalPoints = issues.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
    const completedPoints = issues
      .filter((i) => i.status === "done")
      .reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
    const byStatus: Record<string, number> = {};
    for (const issue of issues) byStatus[issue.status] = (byStatus[issue.status] ?? 0) + 1;

    const burndown: SprintReport["burndown"] = [];
    if (sprint.status !== "planned") {
      const start = sprint.startDate ? new Date(sprint.startDate) : new Date(sprint.createdAt);
      const now = new Date();
      let end: Date;
      if (sprint.status === "completed" && sprint.endDate) end = new Date(sprint.endDate);
      else if (sprint.endDate && new Date(sprint.endDate) < now) end = new Date(sprint.endDate);
      else end = now;
      if (end < start) end = start;

      const acts = await Activity.find({
        issueId: { $in: issues.map((i) => i._id) },
        $or: [{ field: "status" }, { field: "sprintId" }],
      })
        .sort({ createdAt: 1 })
        .select("issueId field newValue createdAt");
      const addedAt = new Map<string, Date>();
      const doneAt = new Map<string, Date>();
      for (const act of acts) {
        const key = act.issueId.toString();
        if (
          act.field === "sprintId" &&
          act.newValue === sprint._id.toString() &&
          !addedAt.has(key)
        ) {
          addedAt.set(key, act.createdAt);
        }
        if (act.field === "status") {
          if (act.newValue === "done") doneAt.set(key, act.createdAt);
          else doneAt.delete(key);
        }
      }

      const dayMs = 24 * 60 * 60 * 1000;
      const startDay = startOfDay(start);
      const endDay = startOfDay(end);
      const totalDays = Math.floor((endDay.getTime() - startDay.getTime()) / dayMs) + 1;
      const step = totalDays > 92 ? Math.ceil(totalDays / 92) : 1;
      for (let t = startDay.getTime(); t <= endDay.getTime(); t += dayMs * step) {
        const dayEnd = new Date(t + dayMs - 1);
        let remainingIssues = 0;
        let remainingPoints = 0;
        for (const issue of issues) {
          const added = addedAt.get(issue._id.toString()) ?? issue.createdAt;
          if (added > dayEnd) continue;
          const done = doneAt.get(issue._id.toString());
          if (done && done <= dayEnd) continue;
          remainingIssues += 1;
          remainingPoints += issue.storyPoints ?? 0;
        }
        burndown.push({
          date: new Date(t).toISOString().slice(0, 10),
          remainingIssues,
          remainingPoints,
        });
      }
    }

    return {
      sprint: sprintToDTO(sprint),
      totalIssues,
      completedIssues,
      incompleteIssues: totalIssues - completedIssues,
      totalPoints,
      completedPoints,
      velocity: completedPoints,
      byStatus,
      burndown,
    };
  },
};
