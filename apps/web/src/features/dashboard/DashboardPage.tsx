import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  Info,
  ListFilter,
  Pencil,
  Plus,
  SquareCheck,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { OverviewReport } from "@frugal/shared-types";
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUS_LABELS,
  ISSUE_STATUSES,
} from "@frugal/shared-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  IssueTypeIcon,
  LoadingState,
  Spinner,
  StatusBadge,
  UserAvatar,
} from "@/components/shared";
import { CreateWorkspaceDialog, useWorkspaces } from "@/components/layout/WorkspaceSwitcher";
import { useResendVerification } from "@/features/auth/hooks";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { useIssues, useSprints } from "@/features/issues/hooks";
import { ProjectFormDialog } from "@/features/projects/ProjectFormDialog";
import { ProjectStatusBadge } from "@/features/projects/ProjectsPage";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { getData, getErrorMessage } from "@/lib/apiClient";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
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

const BANNER_KEY = "frugal-dashboard-banner-dismissed";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function ActivityCard({
  icon: Icon,
  value,
  label,
  sub,
  danger = false,
}: {
  icon: typeof CheckCircle2;
  value: string;
  label: string;
  sub: string;
  danger?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon className={cn("size-5 text-neutral-600", danger && "text-destructive")} />
        </span>
        <span className="min-w-0">
          <span
            className={cn(
              "block truncate text-base font-semibold leading-tight",
              danger && "text-destructive",
            )}
          >
            {value} {label}
          </span>
          <span className="block text-xs text-muted-foreground">{sub}</span>
        </span>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useUiStore((s) => s.workspaceId);
  const workspacesQuery = useWorkspaces();
  const activeWorkspace = (workspacesQuery.data ?? []).find((w) => w.id === workspaceId);
  const projectsQuery = useProjects(activeWorkspace?.id ?? workspaceId);
  const membersQuery = useWorkspaceMembers(activeWorkspace?.id ?? workspaceId);
  const issuesQuery = useIssues({ limit: 100 });
  const sprintsQuery = useSprints(null);
  const resendVerification = useResendVerification();

  const [projectFilter, setProjectFilter] = useState("all");
  const [showProjectFilter, setShowProjectFilter] = useState(false);
  const overviewQuery = useQuery({
    queryKey: ["reports-overview", projectFilter],
    queryFn: () =>
      getData<OverviewReport>(
        projectFilter === "all"
          ? "/reports/overview"
          : `/reports/overview?projectId=${projectFilter}`,
      ),
  });

  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => localStorage.getItem(BANNER_KEY) === "1",
  );

  const projects = projectsQuery.data ?? [];
  const overview = overviewQuery.data;
  const allIssues = issuesQuery.data?.items ?? [];
  const activeSprint = (sprintsQuery.data ?? []).find((s) => s.status === "active");
  const activeSprintIssues = activeSprint
    ? allIssues.filter((i) => i.sprintId === activeSprint.id)
    : [];
  const activeSprintDone = activeSprintIssues.filter((i) => i.status === "done").length;

  const now = Date.now();
  const weekAgo = now - 7 * 86_400_000;
  const weekAhead = now + 7 * 86_400_000;
  const completed7d = allIssues.filter(
    (i) => i.status === "done" && new Date(i.updatedAt).getTime() >= weekAgo,
  ).length;
  const updated7d = allIssues.filter((i) => new Date(i.updatedAt).getTime() >= weekAgo).length;
  const created7d = allIssues.filter((i) => new Date(i.createdAt).getTime() >= weekAgo).length;
  const dueSoon7d = allIssues.filter(
    (i) =>
      i.dueDate &&
      i.status !== "done" &&
      new Date(i.dueDate).getTime() >= now &&
      new Date(i.dueDate).getTime() <= weekAhead,
  ).length;

  const statusData = ISSUE_STATUSES.map((status) => ({
    name: ISSUE_STATUS_LABELS[status],
    status,
    count: overview?.byStatus?.[status] ?? 0,
    fill: STATUS_COLORS[status],
  }));
  const priorityData = ISSUE_PRIORITIES.map((priority) => ({
    name: ISSUE_PRIORITY_LABELS[priority],
    count: overview?.byPriority?.[priority] ?? 0,
    fill: PRIORITY_COLORS[priority],
  }));

  const workload = (() => {
    const byUser = new Map<string, { open: number; points: number }>();
    for (const issue of allIssues) {
      if (!issue.assigneeId || issue.status === "done") continue;
      const entry = byUser.get(issue.assigneeId) ?? { open: 0, points: 0 };
      entry.open += 1;
      entry.points += issue.storyPoints ?? 0;
      byUser.set(issue.assigneeId, entry);
    }
    const members = membersQuery.data ?? [];
    return members
      .map((member) => ({
        member,
        ...(byUser.get(member.userId) ?? { open: 0, points: 0 }),
      }))
      .sort((a, b) => b.open - a.open)
      .slice(0, 5);
  })();
  const maxWorkload = Math.max(1, ...workload.map((w) => w.open));
  const members = membersQuery.data ?? [];
  const recentIssues = overview?.recentIssues ?? [];

  function dismissBanner() {
    setBannerDismissed(true);
    try {
      localStorage.setItem(BANNER_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }

  return (
    <div className="p-4 md:p-6">
      <p className="text-xs text-muted-foreground">Spaces /</p>
      <div className="mt-1 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
          {activeWorkspace?.name?.slice(0, 2).toUpperCase() ?? "W"}
        </span>
        <h1 className="text-lg font-semibold tracking-tight">
          {activeWorkspace?.name ?? "Dashboard"}
        </h1>
        <Button variant="ghost" size="icon" className="size-7 text-neutral-500" asChild>
          <Link to="/teams" aria-label="Team members">
            <Users className="size-4" />
          </Link>
        </Button>
        <span className="flex-1" />
        {activeWorkspace ? (
          <Button size="sm" onClick={() => setCreateProjectOpen(true)}>
            <Plus className="size-4" />
            New project
          </Button>
        ) : null}
      </div>

      {!bannerDismissed ? (
        <div className="mt-3 flex items-start gap-3 rounded-lg bg-blue-50 px-4 py-3.5 dark:bg-blue-950/60">
          <Info className="mt-0.5 size-5 shrink-0 text-blue-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Customise your Reports view to suit your space.</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Head to the Reports tab to easily customise charts and widgets for a dashboard
              tailored to your space.
            </p>
            <p className="mt-1.5 text-sm">
              <Link
                to="/reports"
                className="font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
              >
                Take me to Reports
              </Link>
              <span className="mx-1.5 text-muted-foreground">·</span>
              <button
                type="button"
                onClick={dismissBanner}
                className="text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
              >
                Dismiss
              </button>
            </p>
          </div>
        </div>
      ) : null}

      {user && !user.emailVerifiedAt ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950">
          <p className="text-sm">
            <span className="font-medium">Verify your email</span> to secure your account and enable
            password resets.
          </p>
          <div className="flex items-center gap-2">
            {devVerifyToken ? (
              <Button size="sm" asChild>
                <Link to={`/verify-email?token=${devVerifyToken}`}>Verify email (dev link)</Link>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={resendVerification.isPending}
                onClick={() =>
                  resendVerification.mutate(undefined, {
                    onSuccess: (data) => {
                      if (data.devVerificationToken) setDevVerifyToken(data.devVerificationToken);
                    },
                  })
                }
              >
                {resendVerification.isPending ? <Spinner /> : null}
                Resend verification
              </Button>
            )}
          </div>
        </div>
      ) : null}
      {resendVerification.isError ? (
        <p className="mt-2 text-sm text-destructive">{getErrorMessage(resendVerification.error)}</p>
      ) : null}

      {workspacesQuery.isLoading ? (
        <div className="mt-4">
          <LoadingState rows={4} />
        </div>
      ) : workspacesQuery.isError ? (
        <div className="mt-4">
          <ErrorState
            message={getErrorMessage(workspacesQuery.error)}
            onRetry={() => void workspacesQuery.refetch()}
          />
        </div>
      ) : !activeWorkspace ? (
        <div className="mt-4">
          <EmptyState
            icon={Users}
            title="No workspace yet"
            description="Create a workspace to organize your projects and team."
            action={
              <Button size="sm" onClick={() => setCreateWorkspaceOpen(true)}>
                <Plus className="size-4" />
                Create workspace
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center -space-x-1.5" title="Workspace members">
              {members.slice(0, 6).map((member) => (
                <button
                  key={member.id}
                  type="button"
                  title={member.user?.name ?? "Member"}
                  onClick={() => navigate("/teams")}
                  className="rounded-full ring-2 ring-background transition hover:z-10 hover:ring-primary/60"
                >
                  <UserAvatar
                    user={member.user ?? null}
                    name={member.user?.name}
                    className="size-7"
                  />
                </button>
              ))}
              {members.length > 6 ? (
                <span className="flex size-7 items-center justify-center rounded-full bg-neutral-200 text-[10px] font-semibold text-neutral-600 ring-2 ring-background">
                  +{members.length - 6}
                </span>
              ) : null}
            </div>
            <Button
              variant="outline"
              size="sm"
              className={cn(showProjectFilter && "border-primary text-primary")}
              onClick={() => setShowProjectFilter((v) => !v)}
            >
              <ListFilter className="size-4" />
              Filter
            </Button>
            {showProjectFilter ? (
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                <SelectTrigger className="w-52">
                  <SelectValue placeholder="All projects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All projects</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} ({project.key})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <span className="text-xs text-muted-foreground">
              {greeting()}
              {user?.name ? `, ${user.name.split(" ")[0]}` : ""}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ActivityCard
              icon={CheckCircle2}
              value={String(completed7d)}
              label="completed"
              sub="in the last 7 days"
            />
            <ActivityCard
              icon={Pencil}
              value={String(updated7d)}
              label="updated"
              sub="in the last 7 days"
            />
            <ActivityCard
              icon={SquareCheck}
              value={String(created7d)}
              label="created"
              sub="in the last 7 days"
            />
            <ActivityCard
              icon={CalendarClock}
              value={String(dueSoon7d)}
              label="due soon"
              sub="in the next 7 days"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ActivityCard
              icon={FolderKanban}
              value={projectsQuery.isLoading ? "…" : String(projects.length)}
              label="projects"
              sub="in this workspace"
            />
            <ActivityCard
              icon={SquareCheck}
              value={overview ? String(overview.totalIssues) : "…"}
              label="total issues"
              sub="across your projects"
            />
            <ActivityCard
              icon={CalendarClock}
              value={overview ? String(overview.overdueIssues) : "…"}
              label="overdue"
              sub="past due date, not done"
              danger={(overview?.overdueIssues ?? 0) > 0}
            />
            <ActivityCard
              icon={Users}
              value={overview ? String(overview.myOpenIssues) : "…"}
              label="my assigned tasks"
              sub="open issues for you"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Status overview</CardTitle>
                <CardDescription>
                  Get a snapshot of the status of your work items.{" "}
                  <Link
                    to="/issues"
                    className="font-medium text-blue-700 underline-offset-4 hover:underline dark:text-blue-400"
                  >
                    View all work items
                  </Link>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-6">
                  <div className="relative mx-auto h-52 w-52 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusData}
                          dataKey="count"
                          nameKey="name"
                          innerRadius={62}
                          outerRadius={92}
                          paddingAngle={1}
                        >
                          {statusData.map((entry) => (
                            <Cell key={entry.status} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold leading-none">
                        {overview?.totalIssues ?? 0}
                      </span>
                      <span className="mt-1 max-w-24 truncate text-center text-xs text-muted-foreground">
                        Total work items
                      </span>
                    </div>
                  </div>
                  <ul className="min-w-44 flex-1 space-y-2 text-sm">
                    {statusData.map((entry) => (
                      <li key={entry.status} className="flex items-center gap-2">
                        <span
                          className="size-3 shrink-0 rounded-[4px]"
                          style={{ backgroundColor: entry.fill }}
                        />
                        <span className="flex-1 text-muted-foreground">{entry.name}:</span>
                        <span className="font-medium">{entry.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recent activity</CardTitle>
                <CardDescription>Latest work items across your projects</CardDescription>
              </CardHeader>
              <CardContent>
                {recentIssues.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950">
                      <SquareCheck className="size-6 text-blue-600" />
                    </span>
                    <p className="text-sm font-semibold">No activity yet</p>
                    <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                      Create a few work items and invite some teammates to your space to see your
                      space activity.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {recentIssues.map((issue) => (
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
                        <span className="hidden text-xs text-muted-foreground sm:block">
                          {formatDate(issue.createdAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Issues by priority</CardTitle>
              <CardDescription>Where the urgent work sits</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={priorityData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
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

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm">Project progress</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/projects">View all</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {projects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No projects yet.</p>
                ) : (
                  projects.slice(0, 6).map((project) => {
                    const list = allIssues.filter((i) => i.projectId === project.id);
                    const done = list.filter((i) => i.status === "done").length;
                    const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => navigate(`/projects/${project.id}`)}
                        className="block w-full text-left"
                      >
                        <span className="mb-1 flex items-center gap-2 text-sm">
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {project.name}
                          </span>
                          <ProjectStatusBadge status={project.status} />
                          <span className="text-xs text-muted-foreground">
                            {done}/{list.length}
                          </span>
                        </span>
                        <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm">Sprint progress</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/sprints">Sprints</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {activeSprint ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{activeSprint.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {activeSprint.goal || "No goal set"}
                      {activeSprint.endDate ? ` · ends ${formatDate(activeSprint.endDate)}` : ""}
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-emerald-500"
                        style={{
                          width: `${activeSprintIssues.length > 0 ? Math.round((activeSprintDone / activeSprintIssues.length) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {activeSprintDone}/{activeSprintIssues.length} issues done
                    </p>
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/reports?sprintId=${activeSprint.id}`}>View sprint report</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">No active sprint right now.</p>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/backlog">Plan a sprint</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm">Team workload</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/teams">Team</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {workload.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No team members yet.</p>
                ) : (
                  workload.map(({ member, open, points }) => (
                    <div key={member.id} className="flex items-center gap-2">
                      <UserAvatar
                        user={member.user ?? null}
                        name={member.user?.name}
                        className="size-6"
                      />
                      <span className="w-28 truncate text-sm">
                        {member.user?.name ?? "Unknown"}
                      </span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full bg-primary"
                          style={{ width: `${Math.round((open / maxWorkload) * 100)}%` }}
                        />
                      </span>
                      <span className="w-24 text-right text-xs text-muted-foreground">
                        {open} open · {points} pts
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      <CreateWorkspaceDialog open={createWorkspaceOpen} onOpenChange={setCreateWorkspaceOpen} />
      <ProjectFormDialog
        open={createProjectOpen}
        onOpenChange={setCreateProjectOpen}
        mode="create"
        workspaceId={activeWorkspace?.id ?? workspaceId}
      />
      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />
    </div>
  );
}
