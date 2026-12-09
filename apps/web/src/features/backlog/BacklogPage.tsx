import * as React from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Issue, IssuePriority, PaginatedResponse, Sprint } from "@frugal/shared-types";
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
} from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Spinner,
} from "@/components/shared";
import { IssueCard } from "@/features/boards/IssueCard";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { IssueFormDialog } from "@/features/issues/IssueFormDialog";
import {
  useCompleteSprint,
  useDeleteIssue,
  useIssues,
  useMoveIssue,
  useSprints,
  useStartSprint,
  useUpdateIssueById,
} from "@/features/issues/hooks";
import { useDeleteSprint } from "@/features/sprints/hooks";
import { SprintFormDialog, sprintDurationDays } from "@/features/sprints/SprintFormDialog";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { joinProjectRoom } from "@/lib/socket";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

type GroupBy = "none" | "status" | "priority" | "type" | "assignee";

function groupKey(issue: Issue, groupBy: GroupBy): string {
  if (groupBy === "status") return ISSUE_STATUS_LABELS[issue.status];
  if (groupBy === "priority") return ISSUE_PRIORITY_LABELS[issue.priority];
  if (groupBy === "type") return issue.type;
  if (groupBy === "assignee") return issue.assignee?.name ?? "Unassigned";
  return "";
}

interface SectionProps {
  sectionId: string; // "backlog" or sprint id
  title: string;
  subtitle?: string;
  progress?: { done: number; total: number; points: number; totalPoints: number };
  headerActions?: React.ReactNode;
  issues: Issue[];
  groupBy: GroupBy;
  selected: Set<string>;
  onToggleSelect: (issueId: string) => void;
  onToggleSelectAll: (issueIds: string[]) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpen: (issueId: string) => void;
  onAssignToMe: (issueId: string) => void;
  onSetPriority: (issueId: string, priority: IssuePriority) => void;
  onDelete: (issue: Issue) => void;
  onCreateIssue: () => void;
}

function BacklogSection(props: SectionProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `section:${props.sectionId}`,
    data: { sectionId: props.sectionId },
  });

  const groups = React.useMemo(() => {
    if (props.groupBy === "none") return [{ key: "", issues: props.issues }];
    const map = new Map<string, Issue[]>();
    for (const issue of props.issues) {
      const key = groupKey(issue, props.groupBy);
      const list = map.get(key) ?? [];
      list.push(issue);
      map.set(key, list);
    }
    return [...map.entries()].map(([key, list]) => ({ key, issues: list }));
  }, [props.issues, props.groupBy]);

  const progressPct =
    props.progress && props.progress.total > 0
      ? Math.round((props.progress.done / props.progress.total) * 100)
      : 0;

  const allSelected =
    props.issues.length > 0 && props.issues.every((i) => props.selected.has(i.id));
  const inProgressCount = props.issues.filter(
    (i) => i.status === "in-progress" || i.status === "in-review",
  ).length;
  const doneCount = props.issues.filter((i) => i.status === "done").length;

  return (
    <section className="rounded-lg border border-neutral-100 bg-neutral-50">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={() => props.onToggleSelectAll(props.issues.map((i) => i.id))}
          className="size-4 shrink-0 accent-primary"
          aria-label={`Select all issues in ${props.title}`}
        />
        <button
          type="button"
          onClick={props.onToggleCollapse}
          className="flex size-6 items-center justify-center rounded text-neutral-500 hover:bg-accent"
          aria-label={props.collapsed ? "Expand section" : "Collapse section"}
        >
          {props.collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </button>
        <h2 className="text-sm font-semibold">{props.title}</h2>
        {props.subtitle ? <span className="text-xs text-neutral-500">{props.subtitle}</span> : null}
        <span className="text-xs text-neutral-400">({props.issues.length} work items)</span>
        {props.progress ? (
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-neutral-200">
              <span className="block h-full bg-emerald-500" style={{ width: `${progressPct}%` }} />
            </span>
            <span className="text-xs text-neutral-500">
              {props.progress.done}/{props.progress.total} done · {props.progress.points}/
              {props.progress.totalPoints} pts
            </span>
          </span>
        ) : null}
        <span className="flex-1" />
        <span className="flex items-center gap-1">
          <span className="rounded bg-neutral-200 px-1.5 py-px text-[11px] font-medium text-neutral-600">
            {props.issues.length}
          </span>
          <span className="rounded bg-blue-100 px-1.5 py-px text-[11px] font-medium text-blue-700">
            {inProgressCount}
          </span>
          <span className="rounded bg-emerald-100 px-1.5 py-px text-[11px] font-medium text-emerald-700">
            {doneCount}
          </span>
        </span>
        {props.headerActions}
        <Button variant="outline" size="sm" className="bg-white" onClick={props.onCreateIssue}>
          <Plus className="size-4" />
          Issue
        </Button>
      </div>

      {!props.collapsed ? (
        <div
          ref={setNodeRef}
          className={cn("space-y-2 px-3 pb-3 transition-colors", isOver && "bg-accent/60")}
        >
          {props.issues.length === 0 ? (
            <div
              className={cn(
                "flex h-16 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground",
                isOver && "border-primary/60 text-foreground",
              )}
            >
              Drag issues here
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.key || "__all"} className="space-y-2">
                {props.groupBy !== "none" ? (
                  <p className="px-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.key} · {group.issues.length}
                  </p>
                ) : null}
                {group.issues.map((issue) => (
                  <div key={issue.id} className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={props.selected.has(issue.id)}
                      onChange={() => props.onToggleSelect(issue.id)}
                      className="mt-3 size-4 shrink-0 accent-primary"
                      aria-label={`Select ${issue.issueKey}`}
                    />
                    <div className="min-w-0 flex-1">
                      <IssueCard
                        issue={issue}
                        onOpen={props.onOpen}
                        onAssignToMe={props.onAssignToMe}
                        onSetPriority={props.onSetPriority}
                        onDelete={props.onDelete}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      ) : null}
    </section>
  );
}

export function BacklogPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const workspaceId = useUiStore((s) => s.workspaceId);

  const projectsQuery = useProjects(workspaceId);
  const projects = projectsQuery.data ?? [];
  const paramProjectId = searchParams.get("projectId") ?? "";
  const [selectedProjectId, setSelectedProjectId] = React.useState("");
  const projectId = paramProjectId || selectedProjectId || projects[0]?.id || "";

  const sprintsQuery = useSprints(projectId || null);
  const issuesQuery = useIssues({ projectId: projectId || undefined, limit: 100 });
  const membersQuery = useWorkspaceMembers(workspaceId);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [assigneeFilter, setAssigneeFilter] = React.useState("all");
  const [groupBy, setGroupBy] = React.useState<GroupBy>("none");

  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);
  const [activeIssue, setActiveIssue] = React.useState<Issue | null>(null);
  const [createPreset, setCreatePreset] = React.useState<{ sprintId?: string } | null>(null);
  const [sprintForm, setSprintForm] = React.useState<{
    mode: "create" | "edit";
    sprint?: Sprint;
  } | null>(null);
  const [completeTarget, setCompleteTarget] = React.useState<Sprint | null>(null);
  const [moveIncomplete, setMoveIncomplete] = React.useState(true);
  const [deleteSprintTarget, setDeleteSprintTarget] = React.useState<Sprint | null>(null);
  const [deleteIssueTarget, setDeleteIssueTarget] = React.useState<Issue | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [bulkSprintId, setBulkSprintId] = React.useState("none");
  const [bulkPriority, setBulkPriority] = React.useState<string>("highest");
  const [actionError, setActionError] = React.useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const moveIssue = useMoveIssue();
  const updateIssueById = useUpdateIssueById();
  const deleteIssue = useDeleteIssue();
  const startSprint = useStartSprint();
  const completeSprint = useCompleteSprint();
  const deleteSprint = useDeleteSprint();

  React.useEffect(() => {
    if (projectId) joinProjectRoom(projectId);
  }, [projectId]);

  const allIssues = React.useMemo(() => issuesQuery.data?.items ?? [], [issuesQuery.data]);
  const totalIssues = issuesQuery.data?.total ?? 0;

  const filteredIssues = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return allIssues.filter((issue) => {
      if (statusFilter !== "all" && issue.status !== statusFilter) return false;
      if (priorityFilter !== "all" && issue.priority !== priorityFilter) return false;
      if (typeFilter !== "all" && issue.type !== typeFilter) return false;
      if (assigneeFilter !== "all" && issue.assigneeId !== assigneeFilter) return false;
      if (needle && !`${issue.issueKey} ${issue.title}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
  }, [allIssues, search, statusFilter, priorityFilter, typeFilter, assigneeFilter]);

  const sprints = React.useMemo(() => {
    const rank = (s: Sprint) => (s.status === "active" ? 0 : s.status === "planned" ? 1 : 2);
    return [...(sprintsQuery.data ?? [])].sort((a, b) => rank(a) - rank(b));
  }, [sprintsQuery.data]);

  function sprintProgress(sprintId: string) {
    const list = allIssues.filter((i) => i.sprintId === sprintId);
    return {
      done: list.filter((i) => i.status === "done").length,
      total: list.length,
      points: list.filter((i) => i.status === "done").reduce((s, i) => s + (i.storyPoints ?? 0), 0),
      totalPoints: list.reduce((s, i) => s + (i.storyPoints ?? 0), 0),
    };
  }

  const [collapsedSections, setCollapsedSections] = React.useState<Set<string>>(new Set());
  const collapsedInitRef = React.useRef(false);
  React.useEffect(() => {
    if (!collapsedInitRef.current && sprintsQuery.data) {
      collapsedInitRef.current = true;
      setCollapsedSections(new Set(sprintsQuery.data.map((s) => s.id)));
    }
  }, [sprintsQuery.data]);

  function toggleSection(sectionId: string) {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  }

  function toggleSelectAll(issueIds: string[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      const all = issueIds.every((id) => next.has(id));
      if (all) issueIds.forEach((id) => next.delete(id));
      else issueIds.forEach((id) => next.add(id));
      return next;
    });
  }

  function toggleSelect(issueId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  }

  const handleAssignToMe = React.useCallback(
    (issueId: string) => {
      if (me) updateIssueById.mutate({ issueId, values: { assigneeId: me.id } });
    },
    [me, updateIssueById],
  );

  const handleSetPriority = React.useCallback(
    (issueId: string, priority: IssuePriority) => {
      updateIssueById.mutate({ issueId, values: { priority } });
    },
    [updateIssueById],
  );

  function handleDragStart(event: DragStartEvent) {
    const issue = event.active.data.current?.issue as Issue | undefined;
    setActiveIssue(issue ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const dragged = activeIssue;
    setActiveIssue(null);
    if (!dragged || !event.over) return;

    const overId = String(event.over.id);
    let targetSectionId: string | null = null;
    let overIssueId: string | null = null;

    if (overId.startsWith("section:")) {
      targetSectionId = overId.slice("section:".length);
    } else {
      overIssueId = overId;
      const overIssue = allIssues.find((i) => i.id === overId);
      if (!overIssue) return;
      targetSectionId = overIssue.sprintId ?? "backlog";
    }

    const targetSprintId = targetSectionId === "backlog" ? null : targetSectionId;
    const currentTarget = allIssues.filter((i) => (i.sprintId ?? null) === targetSprintId);
    const withoutDragged = currentTarget.filter((i) => i.id !== dragged.id);
    let insertIndex = withoutDragged.length;
    if (overIssueId) {
      const idx = withoutDragged.findIndex((i) => i.id === overIssueId);
      if (idx >= 0) insertIndex = idx;
    }
    const newOrder = [...withoutDragged];
    newOrder.splice(insertIndex, 0, dragged);
    const orderedIds = newOrder.map((i) => i.id);

    const cacheKey = ["issues", { projectId: projectId || undefined, limit: 100 }] as const;
    const snapshot = queryClient.getQueryData<PaginatedResponse<Issue>>(cacheKey);
    if (snapshot) {
      const optimisticItems = snapshot.items.map((issue) => {
        if (issue.id === dragged.id) {
          return { ...issue, sprintId: targetSprintId, position: insertIndex };
        }
        const idx = orderedIds.indexOf(issue.id);
        return idx >= 0 ? { ...issue, position: idx } : issue;
      });
      queryClient.setQueryData(cacheKey, { ...snapshot, items: optimisticItems });
    }

    moveIssue.mutate(
      {
        issueId: dragged.id,
        values: {
          status: dragged.status,
          sprintId: targetSprintId,
          position: insertIndex,
          orderedIds,
        },
      },
      {
        onError: (error) => {
          if (snapshot) queryClient.setQueryData(cacheKey, snapshot);
          setActionError(getErrorMessage(error));
        },
      },
    );
  }

  async function applyBulkMove() {
    const target = bulkSprintId === "none" ? null : bulkSprintId;
    await Promise.all(
      [...selected].map((issueId) =>
        updateIssueById.mutateAsync({ issueId, values: { sprintId: target } }),
      ),
    );
    setSelected(new Set());
  }

  async function applyBulkPriority() {
    await Promise.all(
      [...selected].map((issueId) =>
        updateIssueById.mutateAsync({
          issueId,
          values: { priority: bulkPriority as IssuePriority },
        }),
      ),
    );
    setSelected(new Set());
  }

  async function applyBulkAssignMe() {
    if (!me) return;
    await Promise.all(
      [...selected].map((issueId) =>
        updateIssueById.mutateAsync({ issueId, values: { assigneeId: me.id } }),
      ),
    );
    setSelected(new Set());
  }

  async function applyBulkDelete() {
    await Promise.all([...selected].map((issueId) => deleteIssue.mutateAsync(issueId)));
    setSelected(new Set());
    setBulkDeleteOpen(false);
  }

  const backlogIssues = filteredIssues.filter((i) => !i.sprintId);

  return (
    <div className="p-4 md:p-6">
      <ProjectTabs projectId={projectId} active="backlog" />
      <PageHeader
        title="Backlog"
        description="Plan sprints and triage issues not yet scheduled."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSprintForm({ mode: "create" })}
              disabled={!projectId}
            >
              <Plus className="size-4" />
              New sprint
            </Button>
            <Button size="sm" onClick={() => setCreatePreset({})} disabled={!projectId}>
              <Plus className="size-4" />
              New issue
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          value={projectId}
          onValueChange={(value) => {
            setSelectedProjectId(value);
            setSelected(new Set());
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

        <div className="relative w-full max-w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search backlog…"
            className="pl-8"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ISSUE_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {ISSUE_STATUS_LABELS[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {ISSUE_PRIORITIES.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {ISSUE_PRIORITY_LABELS[priority]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {ISSUE_TYPES.map((type) => (
              <SelectItem key={type} value={type} className="capitalize">
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All assignees</SelectItem>
            {(membersQuery.data ?? []).map((member) => (
              <SelectItem key={member.id} value={member.userId}>
                {member.user?.name ?? member.userId}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={groupBy} onValueChange={(v) => setGroupBy(v as GroupBy)}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Group by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No grouping</SelectItem>
            <SelectItem value="status">Group: status</SelectItem>
            <SelectItem value="priority">Group: priority</SelectItem>
            <SelectItem value="type">Group: type</SelectItem>
            <SelectItem value="assignee">Group: assignee</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {actionError ? (
        <p className="mb-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {actionError}
          <button type="button" className="ml-2 underline" onClick={() => setActionError(null)}>
            Dismiss
          </button>
        </p>
      ) : null}

      {totalIssues > 100 ? (
        <p className="mb-2 text-xs text-muted-foreground">
          Showing the first 100 issues of {totalIssues}. Use search/filters to narrow down.
        </p>
      ) : null}

      {!workspaceId || projects.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No projects yet"
          description="Create a project first, then plan its backlog and sprints here."
        />
      ) : issuesQuery.isLoading || sprintsQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : issuesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(issuesQuery.error)}
          onRetry={() => void issuesQuery.refetch()}
        />
      ) : (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="space-y-4 pb-20">
            {sprints.map((sprint) => {
              const duration = sprintDurationDays(sprint);
              const subtitle = [
                sprint.startDate && sprint.endDate
                  ? `${formatDate(sprint.startDate)} → ${formatDate(sprint.endDate)}`
                  : null,
                duration ? `${duration}d` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <BacklogSection
                  key={sprint.id}
                  sectionId={sprint.id}
                  title={sprint.name}
                  subtitle={subtitle || undefined}
                  progress={sprintProgress(sprint.id)}
                  issues={filteredIssues.filter((i) => i.sprintId === sprint.id)}
                  groupBy={groupBy}
                  selected={selected}
                  onToggleSelect={toggleSelect}
                  onToggleSelectAll={toggleSelectAll}
                  collapsed={collapsedSections.has(sprint.id)}
                  onToggleCollapse={() => toggleSection(sprint.id)}
                  onOpen={setSelectedIssueId}
                  onAssignToMe={handleAssignToMe}
                  onSetPriority={handleSetPriority}
                  onDelete={setDeleteIssueTarget}
                  onCreateIssue={() => setCreatePreset({ sprintId: sprint.id })}
                  headerActions={
                    <span className="flex items-center gap-1">
                      {sprint.status === "planned" ? (
                        <Badge variant="outline" className="capitalize">
                          planned
                        </Badge>
                      ) : null}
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
                        onClick={() =>
                          navigate(`/reports?sprintId=${sprint.id}&projectId=${projectId}`)
                        }
                      >
                        Report
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="Edit sprint"
                        onClick={() => setSprintForm({ mode: "edit", sprint })}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive hover:text-destructive"
                        aria-label="Delete sprint"
                        onClick={() => setDeleteSprintTarget(sprint)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </span>
                  }
                />
              );
            })}

            <BacklogSection
              sectionId="backlog"
              title="Backlog"
              subtitle="Issues not assigned to a sprint"
              issues={backlogIssues}
              groupBy={groupBy}
              selected={selected}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={toggleSelectAll}
              collapsed={collapsedSections.has("backlog")}
              onToggleCollapse={() => toggleSection("backlog")}
              headerActions={
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white"
                  onClick={() => setSprintForm({ mode: "create" })}
                >
                  Create sprint
                </Button>
              }
              onOpen={setSelectedIssueId}
              onAssignToMe={handleAssignToMe}
              onSetPriority={handleSetPriority}
              onDelete={setDeleteIssueTarget}
              onCreateIssue={() => setCreatePreset({})}
            />
          </div>

          <DragOverlay>
            {activeIssue ? (
              <div className="w-72 rotate-2 rounded-md border bg-card p-2.5 shadow-lg">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {activeIssue.issueKey}
                </p>
                <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug">
                  {activeIssue.title}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {selected.size > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2.5">
            <span className="text-sm font-medium">{selected.size} selected</span>
            <Select value={bulkSprintId} onValueChange={setBulkSprintId}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Move to sprint" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Backlog (no sprint)</SelectItem>
                {sprints.map((sprint) => (
                  <SelectItem key={sprint.id} value={sprint.id}>
                    {sprint.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={updateIssueById.isPending}
              onClick={() => void applyBulkMove()}
            >
              Move
            </Button>
            <Select value={bulkPriority} onValueChange={setBulkPriority}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                {ISSUE_PRIORITIES.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    {ISSUE_PRIORITY_LABELS[priority]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={updateIssueById.isPending}
              onClick={() => void applyBulkPriority()}
            >
              Set priority
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={updateIssueById.isPending}
              onClick={() => void applyBulkAssignMe()}
            >
              Assign to me
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />

      {createPreset !== null ? (
        <IssueFormDialog
          open={createPreset !== null}
          onOpenChange={(open) => {
            if (!open) setCreatePreset(null);
          }}
          mode="create"
          projectId={projectId}
          preset={{ sprintId: createPreset.sprintId }}
        />
      ) : null}

      {sprintForm ? (
        <SprintFormDialog
          open={Boolean(sprintForm)}
          onOpenChange={(open) => {
            if (!open) setSprintForm(null);
          }}
          mode={sprintForm.mode}
          projectId={projectId}
          sprint={sprintForm.sprint}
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
        open={Boolean(deleteSprintTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteSprintTarget(null);
        }}
        title="Delete sprint"
        description={`Delete "${deleteSprintTarget?.name ?? "this sprint"}"? Its issues will move back to the backlog.`}
        confirmLabel="Delete sprint"
        loading={deleteSprint.isPending}
        onConfirm={async () => {
          if (!deleteSprintTarget) return;
          await deleteSprint.mutateAsync(deleteSprintTarget.id);
          setDeleteSprintTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteIssueTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteIssueTarget(null);
        }}
        title="Delete issue"
        description={`Delete ${deleteIssueTarget?.issueKey ?? "this issue"} permanently? This cannot be undone.`}
        confirmLabel="Delete issue"
        loading={deleteIssue.isPending}
        onConfirm={async () => {
          if (!deleteIssueTarget) return;
          await deleteIssue.mutateAsync(deleteIssueTarget.id);
          setDeleteIssueTarget(null);
        }}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title="Delete selected issues"
        description={`Delete ${selected.size} selected issue${selected.size === 1 ? "" : "s"} permanently? This cannot be undone.`}
        confirmLabel="Delete issues"
        loading={deleteIssue.isPending}
        onConfirm={applyBulkDelete}
      />
    </div>
  );
}
