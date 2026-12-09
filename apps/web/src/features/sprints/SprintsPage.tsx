import * as React from "react";
import { CheckCircle2, Flag, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { Issue, Sprint } from "@frugal/shared-types";
import { ISSUE_STATUSES, ISSUE_STATUS_LABELS } from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog, EmptyState, ErrorState, IssueTypeIcon, LoadingState, PageHeader, PriorityBadge, Spinner, UserAvatar } from "@/components/shared";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { useCompleteSprint, useIssues, useSprints, useStartSprint } from "@/features/issues/hooks";
import { useDeleteSprint } from "@/features/sprints/hooks";
import { SprintFormDialog, sprintDurationDays } from "@/features/sprints/SprintFormDialog";
import { useProjects } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { joinProjectRoom } from "@/lib/socket";
import { formatDate } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

function SprintStatusBadge({ status }: { status: Sprint["status"] }) {
  const variant = status === "active" ? "default" : status === "completed" ? "secondary" : "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

function progressOf(issues: Issue[]) {
  const done = issues.filter((i) => i.status === "done");
  return {
    done: done.length,
    total: issues.length,
    points: done.reduce((s, i) => s + (i.storyPoints ?? 0), 0),
    totalPoints: issues.reduce((s, i) => s + (i.storyPoints ?? 0), 0),
  };
}

export function SprintsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const projects = projectsQuery.data ?? [];
  const paramProjectId = searchParams.get("projectId") ?? "";
  const [selectedProjectId, setSelectedProjectId] = React.useState("");
  const projectId = paramProjectId || selectedProjectId || projects[0]?.id || "";

  const sprintsQuery = useSprints(projectId || null);
  const issuesQuery = useIssues({ projectId: projectId || undefined, limit: 100 });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Sprint | null>(null);
  const [completeTarget, setCompleteTarget] = React.useState<Sprint | null>(null);
  const [moveIncomplete, setMoveIncomplete] = React.useState(true);
  const [deleteTarget, setDeleteTarget] = React.useState<Sprint | null>(null);
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const startSprint = useStartSprint();
  const completeSprint = useCompleteSprint();
  const deleteSprint = useDeleteSprint();

  React.useEffect(() => {
    if (projectId) joinProjectRoom(projectId);
  }, [projectId]);

  const sprints = sprintsQuery.data ?? [];
  const allIssues = issuesQuery.data?.items ?? [];
  const activeSprint = sprints.find((s) => s.status === "active");
  const activeIssues = activeSprint ? allIssues.filter((i) => i.sprintId === activeSprint.id) : [];
  const activeProgress = progressOf(activeIssues);

  return (
    <div className="p-4 md:p-6">
      <PageHeader
        title="Sprints"
        description="Plan, run and review sprints for a project."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!projectId}>
            <Plus className="size-4" />
            New sprint
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          value={projectId}
          onValueChange={(value) => {
            setSelectedProjectId(value);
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
        <Button variant="outline" size="sm" asChild>
          <Link to={`/backlog${projectId ? `?projectId=${projectId}` : ""}`}>Open backlog planning</Link>
        </Button>
      </div>

      {actionError ? (
        <p className="mb-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {actionError}
          <button type="button" className="ml-2 underline" onClick={() => setActionError(null)}>
            Dismiss
          </button>
        </p>
      ) : null}

      {!workspaceId || projects.length === 0 ? (
        <EmptyState icon={Flag} title="No projects yet" description="Create a project first, then plan sprints for it." />
      ) : sprintsQuery.isLoading || issuesQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : sprintsQuery.isError ? (
        <ErrorState message={getErrorMessage(sprintsQuery.error)} onRetry={() => void sprintsQuery.refetch()} />
      ) : (
        <div className="space-y-4">
          {activeSprint ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{activeSprint.name}</CardTitle>
                  <SprintStatusBadge status={activeSprint.status} />
                  <span className="flex-1" />
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/reports?sprintId=${activeSprint.id}&projectId=${projectId}`}>Sprint report</Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/boards?projectId=${projectId}`}>Open board</Link>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setCompleteTarget(activeSprint);
                      setMoveIncomplete(true);
                    }}
                  >
                    <CheckCircle2 className="size-4" />
                    Complete sprint
                  </Button>
                </div>
                <CardDescription>
                  {activeSprint.goal || "No goal set"}
                  {activeSprint.startDate && activeSprint.endDate
                    ? ` · ${formatDate(activeSprint.startDate)} → ${formatDate(activeSprint.endDate)} (${sprintDurationDays(activeSprint) ?? "—"} days)`
                    : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {activeProgress.done}/{activeProgress.total} issues done
                    </span>
                    <span>
                      {activeProgress.points}/{activeProgress.totalPoints} points
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{
                        width: `${activeProgress.total > 0 ? Math.round((activeProgress.done / activeProgress.total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-5">
                  {ISSUE_STATUSES.map((status) => {
                    const list = activeIssues.filter((i) => i.status === status);
                    return (
                      <div key={status} className="rounded-lg border bg-muted/30 p-2">
                        <p className="mb-2 flex items-center justify-between px-1 text-xs font-semibold">
                          {ISSUE_STATUS_LABELS[status]}
                          <Badge variant="secondary" className="px-1.5 text-[10px]">
                            {list.length}
                          </Badge>
                        </p>
                        <div className="space-y-1.5">
                          {list.map((issue) => (
                            <button
                              key={issue.id}
                              type="button"
                              onClick={() => setSelectedIssueId(issue.id)}
                              className="block w-full rounded-md border bg-card p-2 text-left shadow-sm transition-colors hover:border-primary/40"
                            >
                              <span className="flex items-center gap-1.5">
                                <IssueTypeIcon type={issue.type} className="size-3.5" />
                                <span className="text-[11px] font-medium text-muted-foreground">{issue.issueKey}</span>
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-sm font-medium leading-snug">
                                {issue.title}
                              </span>
                              <span className="mt-1.5 flex items-center gap-1.5">
                                <PriorityBadge priority={issue.priority} />
                                <span className="flex-1" />
                                <UserAvatar user={issue.assignee ?? null} name={issue.assignee?.name} className="size-5" />
                              </span>
                            </button>
                          ))}
                          {list.length === 0 ? (
                            <p className="px-1 py-2 text-center text-[11px] text-muted-foreground">No issues</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">All sprints</CardTitle>
              <CardDescription>Start, complete, edit or delete sprints for this project.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {sprints.length === 0 ? (
                <EmptyState
                  icon={Flag}
                  title="No sprints yet"
                  description="Create a sprint and drag issues into it from the backlog."
                  action={
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="size-4" />
                      Create sprint
                    </Button>
                  }
                />
              ) : (
                sprints.map((sprint) => {
                  const progress = progressOf(allIssues.filter((i) => i.sprintId === sprint.id));
                  const duration = sprintDurationDays(sprint);
                  return (
                    <div
                      key={sprint.id}
                      className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-medium">
                          {sprint.name}
                          <SprintStatusBadge status={sprint.status} />
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {sprint.goal || "No goal"}
                          {sprint.startDate && sprint.endDate
                            ? ` · ${formatDate(sprint.startDate)} → ${formatDate(sprint.endDate)}${duration ? ` (${duration}d)` : ""}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                          <span
                            className="block h-full bg-emerald-500"
                            style={{
                              width: `${progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                            }}
                          />
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {progress.done}/{progress.total}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {sprint.status === "planned" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={startSprint.isPending}
                            onClick={() =>
                              startSprint.mutate(sprint.id, {
                                onError: (error) => setActionError(getErrorMessage(error)),
                              })
                            }
                          >
                            <Play className="size-3.5" />
                            Start
                          </Button>
                        ) : null}
                        {sprint.status === "active" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setCompleteTarget(sprint);
                              setMoveIncomplete(true);
                            }}
                          >
                            <CheckCircle2 className="size-3.5" />
                            Complete
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/reports?sprintId=${sprint.id}&projectId=${projectId}`)}
                        >
                          Report
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label="Edit sprint"
                          onClick={() => setEditing(sprint)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:text-destructive"
                          aria-label="Delete sprint"
                          onClick={() => setDeleteTarget(sprint)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <SprintFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" projectId={projectId} />
      {editing ? (
        <SprintFormDialog
          open={Boolean(editing)}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          mode="edit"
          projectId={projectId}
          sprint={editing}
        />
      ) : null}

      <Dialog
        open={Boolean(completeTarget)}
        onOpenChange={(open) => {
          if (!open) setCompleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Complete sprint</DialogTitle>
            <DialogDescription>
              Complete “{completeTarget?.name}”? Completed sprints can’t be edited or restarted.
            </DialogDescription>
          </DialogHeader>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={moveIncomplete}
              onChange={(e) => setMoveIncomplete(e.target.checked)}
              className="size-4 accent-primary"
            />
            Move incomplete issues back to the backlog
          </label>
          {completeSprint.isError ? (
            <p className="text-sm text-destructive">{getErrorMessage(completeSprint.error)}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={completeSprint.isPending}
              onClick={() =>
                completeTarget &&
                completeSprint.mutate(
                  { sprintId: completeTarget.id, moveIncompleteToBacklog: moveIncomplete },
                  { onSuccess: () => setCompleteTarget(null) },
                )
              }
            >
              {completeSprint.isPending ? <Spinner /> : null}
              Complete sprint
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete sprint"
        description={`Delete "${deleteTarget?.name ?? "this sprint"}"? Its issues will move back to the backlog.`}
        confirmLabel="Delete sprint"
        loading={deleteSprint.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSprint.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />

      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />
    </div>
  );
}
