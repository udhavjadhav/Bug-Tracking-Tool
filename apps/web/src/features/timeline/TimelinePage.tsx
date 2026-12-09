import * as React from "react";
import { useNavigate } from "react-router-dom";
import { GanttChart } from "lucide-react";
import type { Project } from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/shared";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { useIssues, useSprints } from "@/features/issues/hooks";
import { useProjects } from "@/features/projects/hooks";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { ProjectStatusBadge } from "@/features/projects/ProjectsPage";
import { getErrorMessage } from "@/lib/apiClient";
import { cn, formatDate } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

function parseDate(value?: string | null): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

function projectRange(project: Project): { start: number; end: number } {
  const start = parseDate(project.startDate) ?? parseDate(project.createdAt) ?? Date.now();
  const end = parseDate(project.endDate) ?? parseDate(project.updatedAt) ?? start;
  return { start, end: Math.max(end, start) };
}

export function TimelinePage() {
  const navigate = useNavigate();
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const sprintsQuery = useSprints(null);
  const issuesQuery = useIssues({ limit: 100 });
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);

  const projects = projectsQuery.data ?? [];
  const sprints = sprintsQuery.data ?? [];
  const issues = issuesQuery.data?.items ?? [];

  const range = React.useMemo(() => {
    const times: number[] = [];
    for (const project of projects) {
      const r = projectRange(project);
      times.push(r.start, r.end);
    }
    for (const sprint of sprints) {
      const s = parseDate(sprint.startDate);
      const e = parseDate(sprint.endDate);
      if (s) times.push(s);
      if (e) times.push(e);
    }
    for (const issue of issues) {
      const d = parseDate(issue.dueDate) ?? parseDate(issue.startDate);
      if (d) times.push(d);
    }
    if (times.length === 0) return null;
    const dayMs = 86_400_000;
    return {
      min: Math.min(...times) - dayMs * 3,
      max: Math.max(...times) + dayMs * 3,
    };
  }, [projects, sprints, issues]);

  const monthTicks = React.useMemo(() => {
    if (!range) return [];
    const ticks: { label: string; pct: number }[] = [];
    const cursor = new Date(range.min);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    if (cursor.getTime() < range.min) cursor.setMonth(cursor.getMonth() + 1);
    while (cursor.getTime() <= range.max) {
      ticks.push({
        label: cursor.toLocaleDateString(undefined, { month: "short", year: "2-digit" }),
        pct: ((cursor.getTime() - range.min) / (range.max - range.min)) * 100,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return ticks;
  }, [range]);

  function pct(time: number): number {
    if (!range) return 0;
    return Math.min(100, Math.max(0, ((time - range.min) / (range.max - range.min)) * 100));
  }

  function barStyle(start: number, end: number): React.CSSProperties {
    const left = pct(start);
    const width = Math.max(1.2, pct(end) - left);
    return { left: `${left}%`, width: `${width}%` };
  }

  const isLoading = projectsQuery.isLoading || sprintsQuery.isLoading || issuesQuery.isLoading;
  const loadError = projectsQuery.error ?? sprintsQuery.error ?? issuesQuery.error;

  return (
    <div className="p-4 md:p-6">
      <ProjectTabs projectId={projects[0]?.id} active="timeline" />
      <PageHeader title="Timeline" description="Projects, sprints and due dates on one timeline." />

      {isLoading ? (
        <LoadingState rows={5} />
      ) : loadError ? (
        <ErrorState
          message={getErrorMessage(loadError)}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={GanttChart}
          title="No projects yet"
          description="Create a project with start and end dates to see it on the timeline."
        />
      ) : !range ? (
        <EmptyState
          icon={GanttChart}
          title="No dates yet"
          description="Add start/end dates to projects or sprints to build the timeline."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <div className="min-w-[720px]">
            {/* Axis */}
            <div className="flex border-b bg-muted/40">
              <div className="w-48 shrink-0 border-r px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Project
              </div>
              <div className="relative h-8 flex-1">
                {monthTicks.map((tick) => (
                  <span
                    key={`${tick.label}-${tick.pct}`}
                    className="absolute top-2 -translate-x-1/2 text-[11px] font-medium text-muted-foreground"
                    style={{ left: `${tick.pct}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>

            {projects.map((project) => {
              const r = projectRange(project);
              const projectSprints = sprints.filter((s) => s.projectId === project.id);
              const projectIssues = issues.filter((i) => i.projectId === project.id);
              return (
                <div key={project.id} className="flex border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/projects/${project.id}`)}
                    className="w-48 shrink-0 border-r px-3 py-2 text-left hover:bg-accent/60"
                  >
                    <span className="block truncate text-sm font-medium">{project.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5">
                      <Badge variant="outline" className="px-1 text-[10px]">
                        {project.key}
                      </Badge>
                      <ProjectStatusBadge status={project.status} />
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {formatDate(new Date(r.start).toISOString())} →{" "}
                      {formatDate(new Date(r.end).toISOString())}
                    </span>
                  </button>

                  <div className="relative h-14 flex-1">
                    {monthTicks.map((tick) => (
                      <span
                        key={`${project.id}-${tick.pct}`}
                        className="absolute inset-y-0 w-px bg-border/70"
                        style={{ left: `${tick.pct}%` }}
                      />
                    ))}
                    {/* Project bar */}
                    <div
                      className="absolute top-1/2 h-4 -translate-y-1/2 rounded-full bg-primary/75"
                      style={barStyle(r.start, r.end)}
                      title={`${project.name}: ${formatDate(new Date(r.start).toISOString())} → ${formatDate(new Date(r.end).toISOString())}`}
                    />
                    {/* Sprint segments */}
                    {projectSprints.map((sprint) => {
                      const s = parseDate(sprint.startDate);
                      const e = parseDate(sprint.endDate);
                      if (s === null || e === null) return null;
                      return (
                        <div
                          key={sprint.id}
                          className={cn(
                            "absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full",
                            sprint.status === "completed"
                              ? "bg-emerald-500/90"
                              : sprint.status === "active"
                                ? "bg-sky-500/90"
                                : "bg-amber-500/80",
                          )}
                          style={barStyle(s, e)}
                          title={`${sprint.name} (${sprint.status}): ${formatDate(sprint.startDate)} → ${formatDate(sprint.endDate)}`}
                        />
                      );
                    })}
                    {/* Issue due markers */}
                    {projectIssues.map((issue) => {
                      const due = parseDate(issue.dueDate) ?? parseDate(issue.startDate);
                      if (due === null) return null;
                      const overdue = issue.status !== "done" && due < Date.now();
                      return (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => setSelectedIssueId(issue.id)}
                          className={cn(
                            "absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background shadow-sm",
                            overdue ? "bg-red-500" : "bg-amber-500",
                          )}
                          style={{ left: `${pct(due)}%` }}
                          title={`${issue.issueKey} — ${issue.title} (${formatDate(new Date(due).toISOString())})`}
                          aria-label={`${issue.issueKey} ${issue.title}`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-6 rounded-full bg-primary/75" /> Project
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-6 rounded-full bg-sky-500/90" /> Active sprint
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-6 rounded-full bg-amber-500/80" /> Planned sprint
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-6 rounded-full bg-emerald-500/90" /> Completed sprint
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500" /> Issue due date
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-red-500" /> Overdue
        </span>
      </div>

      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />
    </div>
  );
}
