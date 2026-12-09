import type { OverviewReport } from "@frugal/shared-types";
import { ISSUE_PRIORITIES, ISSUE_STATUSES } from "@frugal/shared-types";
import { getProjectForUser } from "../../utils/access";
import { issueToDTO } from "../../utils/mappers";
import { Issue } from "../issues/issues.model";
import { memberRepository } from "../members/members.repository";
import { projectRepository } from "../projects/projects.repository";

export const reportsService = {
  async overview(userId: string, projectId?: string): Promise<OverviewReport> {
    let filter: Record<string, unknown>;
    if (projectId) {
      await getProjectForUser(userId, projectId);
      filter = { projectId };
    } else {
      const memberships = await memberRepository.findByUser(userId);
      const wsIds = memberships.map((m) => m.workspaceId.toString());
      const projects = wsIds.length ? await projectRepository.findByWorkspaces(wsIds) : [];
      filter = { projectId: { $in: projects.map((p) => p._id) } };
    }

    const byStatus: Record<string, number> = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0]));
    const byPriority: Record<string, number> = Object.fromEntries(
      ISSUE_PRIORITIES.map((p) => [p, 0]),
    );

    const [statusAgg, priorityAgg, totalIssues, recent, overdueIssues, myOpenIssues] =
      await Promise.all([
        Issue.aggregate([{ $match: filter }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
        Issue.aggregate([{ $match: filter }, { $group: { _id: "$priority", count: { $sum: 1 } } }]),
        Issue.countDocuments(filter),
        Issue.find(filter).sort({ createdAt: -1 }).limit(5),
        Issue.countDocuments({
          ...filter,
          dueDate: { $lt: new Date() },
          status: { $ne: "done" },
        }),
        Issue.countDocuments({ ...filter, assigneeId: userId, status: { $ne: "done" } }),
      ]);
    for (const row of statusAgg) byStatus[String(row._id)] = row.count;
    for (const row of priorityAgg) byPriority[String(row._id)] = row.count;

    const doneIssues = byStatus["done"] ?? 0;
    return {
      totalIssues,
      openIssues: totalIssues - doneIssues,
      doneIssues,
      overdueIssues,
      myOpenIssues,
      byStatus,
      byPriority,
      recentIssues: recent.map(issueToDTO),
    };
  },
};
