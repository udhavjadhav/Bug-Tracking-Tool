import * as React from "react";
import { useQuery, useQueries } from "@tanstack/react-query";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { OverviewReport, SprintReport } from "@frugal/shared-types";
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
} from "@frugal/shared-types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EmptyState,
  ErrorState,
  FormField,
  IssueTypeIcon,
  LoadingState,
  PageHeader,
  StatusBadge,
} from "@/components/shared";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { useIssues, useSprintReport, useSprints } from "@/features/issues/hooks";
import { useProjects } from "@/features/projects/hooks";
import { getData, getErrorMessage } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

const STATUS_COLORS: Record<string, string> = {
  backlog: "#94a3b8",
  todo: "#64748b",
  "in-progress": "#3b82f6",
  "in-review": "#8b5cf6",
  done: "#22c55e",
};

const PRIORITY_COLORS: Record<string, string> = {
  lowest: "#94a3b8",
  low: "#38bdf8",
  medium: "#f59e0b",
  high: "#f97316",
  highest: "#ef4444",
};

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-xl">{value}</CardTitle>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
}

export function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const projects = projectsQuery.data ?? [];
  const paramProjectId = searchParams.get("projectId") ?? "";
  const [selectedProjectId, setSelectedProjectId] = React.useState("");
  const projectId = paramProjectId || selectedProjectId || projects[0]?.id || "";

  const sprintsQuery = useSprints(projectId || null);
  const sprints = sprintsQuery.data ?? [];
  const paramSprintId = searchParams.get("sprintId") ?? "";
  const [selectedSprintId, setSelectedSprintId] = React.useState("");
  const sprintId =
    paramSprintId ||
    selectedSprintId ||
    sprints.find((s) => s.status === "active")?.id ||
    sprints.find((s) => s.status === "completed")?.id ||
    sprints[0]?.id ||
    "";

  const reportQuery = useSprintReport(sprintId || null);
  const sprintIssuesQuery = useIssues({
    projectId: projectId || undefined,
    sprintId: sprintId || undefined,
    limit: 100,
  });
  const projectIssuesQuery = useIssues({ projectId: projectId || undefined, limit: 100 });
  const overviewQuery = useQuery({
    queryKey: ["reports-overview", projectId],
    queryFn: () => getData<OverviewReport>(`/reports/overview?projectId=${projectId}`),
    enabled: Boolean(projectId),
  });

  const completedSprints = sprints.filter((s) => s.status === "completed").slice(-10);
  const velocityQueries = useQueries({
    queries: completedSprints.map((sprint) => ({
      queryKey: ["sprint-report", sprint.id],
      queryFn: () => getData<SprintReport>(`/sprints/${sprint.id}/report`),
    })),
  });
  const velocityData = completedSprints.map((sprint, index) => ({
    name: sprint.name,
    velocity: velocityQueries[index]?.data?.completedPoints ?? 0,
  }));

  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);
  const [dueFrom, setDueFrom] = React.useState("");
  const [dueTo, setDueTo] = React.useState("");

  const report = reportQuery.data;
  const sprintIssues = sprintIssuesQuery.data?.items ?? [];
  const completedIssues = sprintIssues.filter((i) => i.status === "done");
  const incompleteIssues = sprintIssues.filter((i) => i.status !== "done");
  const progressPct =
    report && report.totalIssues > 0
      ? Math.round((report.completedIssues / report.totalIssues) * 100)
      : 0;

  const burndownData = (report?.burndown ?? []).map((point, index, arr) => ({
    date: formatDate(point.date),
    remainingPoints: point.remainingPoints,
    ideal:
      arr.length <= 1
        ? point.remainingPoints
        : Math.round((report?.totalPoints ?? 0) * (1 - index / (arr.length - 1))),
  }));

  const statusData = ISSUE_STATUSES.map((status) => ({
    name: ISSUE_STATUS_LABELS[status],
    count: report?.byStatus?.[status] ?? 0,
    fill: STATUS_COLORS[status],
  }));
  const priorityData = ISSUE_PRIORITIES.map((priority) => ({
    name: ISSUE_PRIORITY_LABELS[priority],
    count: overviewQuery.data?.byPriority?.[priority] ?? 0,
    fill: PRIORITY_COLORS[priority],
  }));
  const completionData = report
    ? [
        { name: "Completed", value: report.completedIssues, fill: "#22c55e" },
        { name: "Pending", value: report.incompleteIssues, fill: "#94a3b8" },
      ]
    : [];

  const overdueIssues = (projectIssuesQuery.data?.items ?? [])
    .filter(
      (issue) =>
        issue.dueDate && issue.status !== "done" && new Date(issue.dueDate).getTime() < Date.now(),
    )
    .filter((issue) => {
      if (dueFrom && new Date(issue.dueDate!).getTime() < new Date(dueFrom).getTime()) return false;
      if (dueTo && new Date(issue.dueDate!).getTime() > new Date(dueTo).getTime() + 86_400_000)
        return false;
      return true;
    })
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());

  return (
    <div className="p-4 md:p-6">
      <PageHeader title="Reports" description="Sprint burndown, velocity and project analytics." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          value={projectId}
          onValueChange={(value) => {
            setSelectedProjectId(value);
            setSelectedSprintId("");
            setSearchParams({ projectId: value });
          }}
          disabled={projects.length === 0}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name} ({project.key})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={sprintId}
          onValueChange={(value) => {
            setSelectedSprintId(value);
            setSearchParams({ projectId, sprintId: value });
          }}
          disabled={sprints.length === 0}
        >
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Select sprint" />
          </SelectTrigger>
          <SelectContent>
            {sprints.map((sprint) => (
              <SelectItem key={sprint.id} value={sprint.id}>
                {sprint.name} ({sprint.status})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!workspaceId || projects.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No projects yet"
          description="Create a project to see its reports."
        />
      ) : sprints.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No sprints yet"
          description="Create a sprint in the backlog to generate a report."
        />
      ) : reportQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : reportQuery.isError || !report ? (
        <ErrorState
          message={reportQuery.error ? getErrorMessage(reportQuery.error) : "Report unavailable."}
          onRetry={() => void reportQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          {overviewQuery.data ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Project issues (total)"
                value={String(overviewQuery.data.totalIssues)}
              />
              <StatCard label="Open" value={String(overviewQuery.data.openIssues)} />
              <StatCard label="Done" value={String(overviewQuery.data.doneIssues)} />
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Sprint issues" value={String(report.totalIssues)} />
            <StatCard label="Completed" value={String(report.completedIssues)} />
            <StatCard label="Incomplete" value={String(report.incompleteIssues)} />
            <StatCard
              label="Velocity (points)"
              value={String(report.velocity)}
              hint="Story points completed"
            />
            <StatCard
              label="Progress"
              value={`${progressPct}%`}
              hint={`${report.completedPoints}/${report.totalPoints} points`}
            />
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Burndown — {report.sprint.name}</CardTitle>
              <CardDescription>
                Remaining story points per day
                {report.sprint.startDate && report.sprint.endDate
                  ? ` · ${formatDate(report.sprint.startDate)} → ${formatDate(report.sprint.endDate)}`
                  : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {burndownData.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No burndown data yet"
                  description="The burndown chart appears once the sprint is started."
                />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart
                    data={burndownData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="remainingPoints"
                      name="Remaining points"
                      stroke="#18181b"
                      fill="#18181b"
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="ideal"
                      name="Ideal"
                      stroke="#94a3b8"
                      strokeDasharray="5 4"
                      strokeWidth={1.5}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Issues by status</CardTitle>
                <CardDescription>This sprint</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={statusData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip cursor={{ fill: "transparent" }} />
                    <Bar dataKey="count" name="Issues" radius={[4, 4, 0, 0]}>
                      {statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Completed vs pending</CardTitle>
                <CardDescription>This sprint</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={completionData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {completionData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                  {completionData.map((entry) => (
                    <span key={entry.name} className="flex items-center gap-1.5">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: entry.fill }}
                      />
                      {entry.name} ({entry.value})
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Issues by priority</CardTitle>
                <CardDescription>Whole project</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={priorityData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip cursor={{ fill: "transparent" }} />
                    <Bar dataKey="count" name="Issues" radius={[4, 4, 0, 0]}>
                      {priorityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {velocityData.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Sprint velocity</CardTitle>
                <CardDescription>Story points completed per finished sprint</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={velocityData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip cursor={{ fill: "transparent" }} />
                    <Bar dataKey="velocity" name="Points" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Completed issues ({completedIssues.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {completedIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <IssueTypeIcon type={issue.type} className="size-3.5" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {issue.issueKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {issue.storyPoints ?? "—"} pts
                    </span>
                  </button>
                ))}
                {completedIssues.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">Nothing completed yet.</p>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Incomplete issues ({incompleteIssues.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {incompleteIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <IssueTypeIcon type={issue.type} className="size-3.5" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {issue.issueKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                    <StatusBadge status={issue.status} />
                    <span className="text-xs text-muted-foreground">
                      {issue.storyPoints ?? "—"} pts
                    </span>
                  </button>
                ))}
                {incompleteIssues.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">Everything is done.</p>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Overdue issues ({overdueIssues.length})</CardTitle>
              <CardDescription>Past due date and not done — filter by due window.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <FormField label="Due from">
                  <Input
                    type="date"
                    value={dueFrom}
                    onChange={(e) => setDueFrom(e.target.value)}
                    className="w-44"
                  />
                </FormField>
                <FormField label="Due to">
                  <Input
                    type="date"
                    value={dueTo}
                    onChange={(e) => setDueTo(e.target.value)}
                    className="w-44"
                  />
                </FormField>
              </div>
              <div className="space-y-1">
                {overdueIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <IssueTypeIcon type={issue.type} className="size-3.5" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {issue.issueKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                    <StatusBadge status={issue.status} />
                    <span className="text-xs font-medium text-destructive">
                      {formatDate(issue.dueDate)}
                    </span>
                  </button>
                ))}
                {overdueIssues.length === 0 ? (
                  <p className="py-2 text-sm text-muted-foreground">
                    No overdue issues in this window.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />
    </div>
  );
}
