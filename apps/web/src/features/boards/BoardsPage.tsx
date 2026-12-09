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
  BarChart3,
  Check,
  ChevronDown,
  ChevronsLeftRight,
  Layers,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  SquareKanban,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type {
  Board,
  BoardColumn,
  Issue,
  IssuePriority,
  IssueStatus,
  PaginatedResponse,
} from "@frugal/shared-types";
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
} from "@frugal/shared-types";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  FormField,
  LoadingState,
  Spinner,
  UserAvatar,
} from "@/components/shared";
import { IssueCard } from "@/features/boards/IssueCard";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { IssueFormDialog } from "@/features/issues/IssueFormDialog";
import {
  useBoardIssues,
  useBoards,
  useCreateBoard,
  useCreateColumn,
  useDeleteBoard,
  useDeleteColumn,
  useDeleteIssue,
  useMoveIssue,
  useReorderColumns,
  useSprints,
  useUpdateColumn,
  useUpdateIssueById,
} from "@/features/issues/hooks";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { joinProjectRoom } from "@/lib/socket";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

type GroupBy = "none" | "assignee" | "priority" | "status";

function groupKey(issue: Issue, groupBy: GroupBy): string {
  if (groupBy === "assignee") return issue.assignee?.name ?? "Unassigned";
  if (groupBy === "priority") return ISSUE_PRIORITY_LABELS[issue.priority];
  if (groupBy === "status") return ISSUE_STATUS_LABELS[issue.status];
  return "";
}

interface ColumnProps {
  column: BoardColumn;
  issues: Issue[];
  groupBy: GroupBy;
  subtaskCounts: Map<string, { total: number; done: number }>;
  onOpen: (issueId: string) => void;
  onAssignToMe: (issueId: string) => void;
  onSetPriority: (issueId: string, priority: IssuePriority) => void;
  onDelete: (issue: Issue) => void;
  onQuickCreate: (column: BoardColumn) => void;
  onRename: (column: BoardColumn) => void;
  onMove: (column: BoardColumn, direction: "left" | "right") => void;
  onDeleteColumn: (column: BoardColumn) => void;
  renaming: boolean;
  renameValue: string;
  onRenameValueChange: (value: string) => void;
  onRenameCommit: () => void;
  onRenameCancel: () => void;
}

function BoardColumnView(props: ColumnProps) {
  const { column, issues, groupBy } = props;
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
    data: { column },
  });

  const groups = React.useMemo(() => {
    if (groupBy === "none") return [{ key: "", issues }];
    const map = new Map<string, Issue[]>();
    for (const issue of issues) {
      const key = groupKey(issue, groupBy);
      const list = map.get(key) ?? [];
      list.push(issue);
      map.set(key, list);
    }
    return [...map.entries()].map(([key, list]) => ({ key, issues: list }));
  }, [issues, groupBy]);

  const renderCard = (issue: Issue) => {
    const counts = props.subtaskCounts.get(issue.id);
    return (
      <IssueCard
        key={issue.id}
        issue={issue}
        subtaskTotal={counts?.total ?? 0}
        subtaskDone={counts?.done ?? 0}
        onOpen={props.onOpen}
        onAssignToMe={props.onAssignToMe}
        onSetPriority={props.onSetPriority}
        onDelete={props.onDelete}
      />
    );
  };

  return (
    <div className="flex w-[300px] shrink-0 flex-col rounded-xl bg-neutral-100 p-2">
      <div className="flex items-center gap-1 px-1.5 pb-2 pt-1">
        {props.renaming ? (
          <Input
            autoFocus
            value={props.renameValue}
            onChange={(e) => props.onRenameValueChange(e.target.value)}
            onBlur={props.onRenameCommit}
            onKeyDown={(e) => {
              if (e.key === "Enter") props.onRenameCommit();
              if (e.key === "Escape") props.onRenameCancel();
            }}
            className="h-7 flex-1 bg-white text-[13px] font-medium"
          />
        ) : (
          <>
            <h3 className="flex-1 truncate text-[13px] font-medium text-neutral-600">
              {column.title}
            </h3>
            <span className="text-xs text-neutral-400">{issues.length}</span>
            <span
              className="flex size-6 items-center justify-center text-neutral-400"
              title="Drag cards between columns to change status"
            >
              <ChevronsLeftRight className="size-3.5" />
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 text-neutral-500 hover:text-neutral-800"
                  aria-label="Column actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => props.onRename(column)}>
                  Rename column
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => props.onMove(column, "left")}>
                  Move left
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => props.onMove(column, "right")}>
                  Move right
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => props.onDeleteColumn(column)}
                >
                  Delete column
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 space-y-2 overflow-y-auto px-0.5 pb-1 transition-colors",
          isOver && "rounded-lg bg-white/60",
        )}
      >
        {issues.length === 0 ? (
          <div
            className={cn(
              "flex h-20 items-center justify-center rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-400",
              isOver && "border-primary/60 text-foreground",
            )}
          >
            Drop issues here
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.key || "__all"} className="space-y-2">
              {groupBy !== "none" ? (
                <p className="px-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                  {group.key} · {group.issues.length}
                </p>
              ) : null}
              {group.issues.map(renderCard)}
            </div>
          ))
        )}

        <button
          type="button"
          onClick={() => props.onQuickCreate(column)}
          className="flex w-full items-center justify-center rounded-md border border-neutral-200 bg-white/70 py-1.5 text-neutral-500 transition-colors hover:bg-white hover:text-neutral-800"
          aria-label={`Add issue to ${column.title}`}
        >
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function BoardsPage() {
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

  const boardsQuery = useBoards(projectId || null);
  const boards = boardsQuery.data ?? [];
  const [selectedBoardId, setSelectedBoardId] = React.useState("");
  const board: Board | undefined = boards.find((b) => b.id === selectedBoardId) ?? boards[0];

  const issuesQuery = useBoardIssues(projectId || null);
  const membersQuery = useWorkspaceMembers(workspaceId);
  const sprintsQuery = useSprints(projectId || null);
  const activeSprint = (sprintsQuery.data ?? []).find((s) => s.status === "active");

  const [search, setSearch] = React.useState("");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [assigneeFilter, setAssigneeFilter] = React.useState("all");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [groupBy, setGroupBy] = React.useState<GroupBy>("none");
  const [showFilters, setShowFilters] = React.useState(false);

  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);
  const [activeIssue, setActiveIssue] = React.useState<Issue | null>(null);
  const [quickCreateColumn, setQuickCreateColumn] = React.useState<BoardColumn | null>(null);
  const [newBoardOpen, setNewBoardOpen] = React.useState(false);
  const [newBoardName, setNewBoardName] = React.useState("");
  const [newColumnOpen, setNewColumnOpen] = React.useState(false);
  const [newColumnTitle, setNewColumnTitle] = React.useState("");
  const [newColumnStatus, setNewColumnStatus] = React.useState<IssueStatus>("todo");
  const [deleteColumnTarget, setDeleteColumnTarget] = React.useState<BoardColumn | null>(null);
  const [deleteColumnMoveTo, setDeleteColumnMoveTo] = React.useState("");
  const [deleteBoardOpen, setDeleteBoardOpen] = React.useState(false);
  const [deleteIssueTarget, setDeleteIssueTarget] = React.useState<Issue | null>(null);
  const [renameColumnId, setRenameColumnId] = React.useState<string | null>(null);
  const [renameValue, setRenameValue] = React.useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  React.useEffect(() => {
    if (projectId) joinProjectRoom(projectId);
  }, [projectId]);

  const moveIssue = useMoveIssue();
  const createBoard = useCreateBoard();
  const deleteBoard = useDeleteBoard();
  const createColumn = useCreateColumn(board?.id ?? "");
  const updateColumn = useUpdateColumn(board?.id ?? "");
  const deleteColumn = useDeleteColumn(board?.id ?? "");
  const reorderColumns = useReorderColumns(board?.id ?? "");
  const deleteIssue = useDeleteIssue();
  const updateIssueById = useUpdateIssueById();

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

  const allIssues = React.useMemo(() => issuesQuery.data?.items ?? [], [issuesQuery.data]);
  const totalIssues = issuesQuery.data?.total ?? 0;

  const boardIssues = React.useMemo(() => {
    if (!board) return [];
    return allIssues.filter((issue) => issue.boardId === board.id || !issue.boardId);
  }, [allIssues, board]);

  const filteredIssues = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return boardIssues.filter((issue) => {
      if (priorityFilter !== "all" && issue.priority !== priorityFilter) return false;
      if (typeFilter !== "all" && issue.type !== typeFilter) return false;
      if (assigneeFilter !== "all" && issue.assigneeId !== assigneeFilter) return false;
      if (needle) {
        const haystack = `${issue.issueKey} ${issue.title}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [boardIssues, search, priorityFilter, typeFilter, assigneeFilter]);

  const columns = board?.columns ?? [];

  const issuesByColumn = React.useMemo(() => {
    const assigned = new Set<string>();
    const map = new Map<string, Issue[]>();
    for (const column of columns) {
      const list = filteredIssues.filter(
        (issue) => issue.status === column.status && !assigned.has(issue.id),
      );
      list.forEach((issue) => assigned.add(issue.id));
      map.set(column.id, list);
    }
    const unmatched = filteredIssues.filter((issue) => !assigned.has(issue.id));
    return { map, unmatched };
  }, [columns, filteredIssues]);

  const subtaskCounts = React.useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const issue of allIssues) {
      if (!issue.parentId) continue;
      const entry = map.get(issue.parentId) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (issue.status === "done") entry.done += 1;
      map.set(issue.parentId, entry);
    }
    return map;
  }, [allIssues]);

  function handleDragStart(event: DragStartEvent) {
    const issue = event.active.data.current?.issue as Issue | undefined;
    setActiveIssue(issue ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const dragged = activeIssue;
    setActiveIssue(null);
    if (!dragged || !event.over || !board) return;

    const overId = String(event.over.id);
    let targetColumn: BoardColumn | undefined;
    let overIssueId: string | null = null;

    if (overId.startsWith("column:")) {
      targetColumn = columns.find((c) => c.id === overId.slice("column:".length));
    } else {
      overIssueId = overId;
      for (const column of columns) {
        if ((issuesByColumn.map.get(column.id) ?? []).some((i) => i.id === overId)) {
          targetColumn = column;
          break;
        }
      }
    }
    if (!targetColumn) return;

    const currentTarget = boardIssues.filter(
      (issue) =>
        issue.status === targetColumn!.status &&
        (columns
          .slice(0, columns.indexOf(targetColumn!))
          .every((c) => c.status !== targetColumn!.status) ||
          issue.id === dragged.id),
    );
    const withoutDragged = currentTarget.filter((issue) => issue.id !== dragged.id);
    let insertIndex = withoutDragged.length;
    if (overIssueId) {
      const idx = withoutDragged.findIndex((issue) => issue.id === overIssueId);
      if (idx >= 0) insertIndex = idx;
    }
    const newOrder = [...withoutDragged];
    newOrder.splice(insertIndex, 0, dragged);
    const orderedIds = newOrder.map((issue) => issue.id);

    const cacheKey = ["board-issues", projectId] as const;
    const snapshot = queryClient.getQueryData<PaginatedResponse<Issue>>(cacheKey);
    if (snapshot) {
      const optimisticItems = snapshot.items.map((issue) => {
        if (issue.id === dragged.id) {
          return {
            ...issue,
            status: targetColumn!.status,
            boardId: board.id,
            position: insertIndex,
          };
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
          status: targetColumn.status,
          boardId: board.id,
          position: insertIndex,
          orderedIds,
        },
      },
      {
        onError: () => {
          if (snapshot) queryClient.setQueryData(cacheKey, snapshot);
        },
      },
    );
  }

  function handleMoveColumn(column: BoardColumn, direction: "left" | "right") {
    const ids = columns.map((c) => c.id);
    const index = ids.indexOf(column.id);
    const swapIndex = direction === "left" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= ids.length) return;
    [ids[index], ids[swapIndex]] = [ids[swapIndex], ids[index]];
    reorderColumns.mutate(ids);
  }

  function commitRename() {
    if (!renameColumnId) return;
    const column = columns.find((c) => c.id === renameColumnId);
    const title = renameValue.trim();
    if (column && title && title !== column.title) {
      updateColumn.mutate({ columnId: renameColumnId, values: { title } });
    }
    setRenameColumnId(null);
  }

  const members = membersQuery.data ?? [];

  return (
    <div className="flex h-full flex-col p-4 md:p-6">
      <ProjectTabs
        projectId={projectId}
        active="board"
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 text-neutral-500"
                aria-label="Project actions"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => projectId && navigate(`/projects/${projectId}`)}>
                Project overview
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/teams")}>Team members</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setNewBoardOpen(true)}>New board</DropdownMenuItem>
              {board ? (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setDeleteBoardOpen(true)}
                >
                  Delete board
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search board"
            className="pl-8"
          />
        </div>

        {members.length > 0 ? (
          <div className="flex items-center -space-x-1.5" title="Filter by assignee">
            {members.slice(0, 5).map((member) => (
              <button
                key={member.id}
                type="button"
                title={member.user?.name ?? "Assignee"}
                onClick={() =>
                  setAssigneeFilter((prev) => (prev === member.userId ? "all" : member.userId))
                }
                className={cn(
                  "rounded-full ring-2 ring-background transition hover:z-10 hover:ring-primary/60",
                  assigneeFilter === member.userId && "ring-primary",
                )}
              >
                <UserAvatar
                  user={member.user ?? null}
                  name={member.user?.name}
                  className="size-6"
                />
              </button>
            ))}
            {members.length > 5 ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-neutral-200 text-[10px] font-semibold text-neutral-600 ring-2 ring-background">
                +{members.length - 5}
              </span>
            ) : null}
          </div>
        ) : null}

        <Button
          variant="outline"
          size="sm"
          className={cn(showFilters && "border-primary text-primary")}
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal className="size-4" />
          Filter
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Layers className="size-4" />
              Group
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {(
              [
                ["none", "No grouping"],
                ["assignee", "Assignee"],
                ["priority", "Priority"],
                ["status", "Status"],
              ] as [GroupBy, string][]
            ).map(([value, label]) => (
              <DropdownMenuItem key={value} onSelect={() => setGroupBy(value)}>
                {label}
                {groupBy === value ? <Check className="ml-auto size-4" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <span className="flex-1" />

        {activeSprint ? (
          <Button variant="outline" size="sm" onClick={() => navigate("/sprints")}>
            <RefreshCw className="size-3.5" />
            {activeSprint.name}
          </Button>
        ) : null}

        <Button variant="ghost" size="icon" className="size-8 text-neutral-500" asChild>
          <Link to="/reports" aria-label="Reports">
            <BarChart3 className="size-4" />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-neutral-500"
          aria-label="Toggle filters"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal className="size-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-neutral-500"
              aria-label="Board actions"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setNewBoardOpen(true)}>New board</DropdownMenuItem>
            {board ? (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => setDeleteBoardOpen(true)}
              >
                Delete board
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {showFilters ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Select
            value={projectId}
            onValueChange={(value) => {
              setSelectedProjectId(value);
              setSelectedBoardId("");
              setSearchParams({ projectId: value });
            }}
            disabled={projects.length === 0}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.key})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {boards.length > 0 ? (
            <Select value={board?.id ?? ""} onValueChange={setSelectedBoardId}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Select board" />
              </SelectTrigger>
              <SelectContent>
                {boards.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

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
              {members.map((member) => (
                <SelectItem key={member.id} value={member.userId}>
                  {member.user?.name ?? member.userId}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {totalIssues > 100 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Showing the first 100 issues of {totalIssues}. Use search/filters or the Issues page for
          the full list.
        </p>
      ) : null}

      {!workspaceId || projects.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={SquareKanban}
            title="No projects yet"
            description="Create a project first, then its board will appear here."
          />
        </div>
      ) : boardsQuery.isLoading || issuesQuery.isLoading ? (
        <div className="mt-4">
          <LoadingState rows={5} />
        </div>
      ) : boardsQuery.isError ? (
        <div className="mt-4">
          <ErrorState
            message={getErrorMessage(boardsQuery.error)}
            onRetry={() => void boardsQuery.refetch()}
          />
        </div>
      ) : !board ? (
        <div className="mt-4">
          <EmptyState
            icon={SquareKanban}
            title="No boards yet"
            description="Create a board to start tracking work visually."
            action={
              <Button size="sm" onClick={() => setNewBoardOpen(true)}>
                <Plus className="size-4" />
                Create board
              </Button>
            }
          />
        </div>
      ) : issuesQuery.isError ? (
        <div className="mt-4">
          <ErrorState
            message={getErrorMessage(issuesQuery.error)}
            onRetry={() => void issuesQuery.refetch()}
          />
        </div>
      ) : (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="mt-3 flex flex-1 gap-3 overflow-x-auto pb-2">
            {columns.map((column) => (
              <BoardColumnView
                key={column.id}
                column={column}
                issues={issuesByColumn.map.get(column.id) ?? []}
                groupBy={groupBy}
                subtaskCounts={subtaskCounts}
                onOpen={setSelectedIssueId}
                onAssignToMe={handleAssignToMe}
                onSetPriority={handleSetPriority}
                onDelete={setDeleteIssueTarget}
                onQuickCreate={setQuickCreateColumn}
                onRename={(col) => {
                  setRenameColumnId(col.id);
                  setRenameValue(col.title);
                }}
                onMove={handleMoveColumn}
                onDeleteColumn={(col) => {
                  setDeleteColumnTarget(col);
                  const firstOther = columns.find((c) => c.id !== col.id);
                  setDeleteColumnMoveTo(firstOther?.id ?? "");
                }}
                renaming={renameColumnId === column.id}
                renameValue={renameValue}
                onRenameValueChange={setRenameValue}
                onRenameCommit={commitRename}
                onRenameCancel={() => setRenameColumnId(null)}
              />
            ))}

            {issuesByColumn.unmatched.length > 0 ? (
              <div className="flex w-[300px] shrink-0 flex-col rounded-xl bg-neutral-100 p-2">
                <div className="px-1.5 pb-2 pt-1">
                  <h3 className="text-[13px] font-medium text-neutral-500">No matching column</h3>
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto px-0.5 pb-1">
                  {issuesByColumn.unmatched.map((issue) => {
                    const counts = subtaskCounts.get(issue.id);
                    return (
                      <IssueCard
                        key={issue.id}
                        issue={issue}
                        subtaskTotal={counts?.total ?? 0}
                        subtaskDone={counts?.done ?? 0}
                        onOpen={setSelectedIssueId}
                        onAssignToMe={handleAssignToMe}
                        onSetPriority={handleSetPriority}
                        onDelete={setDeleteIssueTarget}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setNewColumnOpen(true)}
              className="flex h-24 w-[300px] shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 text-sm font-medium text-neutral-500 transition-colors hover:border-primary/50 hover:text-foreground"
            >
              <Plus className="size-4" />
              Add column
            </button>
          </div>

          <DragOverlay>
            {activeIssue ? (
              <div className="w-[300px] rotate-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-lg">
                <p className="text-[11px] font-medium text-neutral-500">{activeIssue.issueKey}</p>
                <p className="mt-1 line-clamp-2 text-sm leading-snug text-neutral-800">
                  {activeIssue.title}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />

      {quickCreateColumn && board ? (
        <IssueFormDialog
          open={Boolean(quickCreateColumn)}
          onOpenChange={(open) => {
            if (!open) setQuickCreateColumn(null);
          }}
          mode="create"
          projectId={projectId}
          preset={{ boardId: board.id, status: quickCreateColumn.status }}
        />
      ) : null}

      <Dialog open={newBoardOpen} onOpenChange={setNewBoardOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New board</DialogTitle>
            <DialogDescription>
              Boards start with Backlog, To Do, In Progress, In Review and Done columns.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Board name">
            <Input
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="Main Board"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && newBoardName.trim()) {
                  createBoard.mutate(
                    { projectId, name: newBoardName.trim() },
                    {
                      onSuccess: (created) => {
                        setSelectedBoardId(created.id);
                        setNewBoardOpen(false);
                        setNewBoardName("");
                      },
                    },
                  );
                }
              }}
            />
          </FormField>
          {createBoard.isError ? (
            <p className="text-sm text-destructive">{getErrorMessage(createBoard.error)}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewBoardOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newBoardName.trim() || createBoard.isPending}
              onClick={() =>
                createBoard.mutate(
                  { projectId, name: newBoardName.trim() },
                  {
                    onSuccess: (created) => {
                      setSelectedBoardId(created.id);
                      setNewBoardOpen(false);
                      setNewBoardName("");
                    },
                  },
                )
              }
            >
              {createBoard.isPending ? <Spinner /> : null}
              Create board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={newColumnOpen} onOpenChange={setNewColumnOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add column</DialogTitle>
            <DialogDescription>
              New columns are appended to the right of the board.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Column title">
              <Input
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
                placeholder="QA Review"
                autoFocus
              />
            </FormField>
            <FormField label="Status">
              <Select
                value={newColumnStatus}
                onValueChange={(v) => setNewColumnStatus(v as IssueStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ISSUE_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {ISSUE_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {createColumn.isError ? (
              <p className="text-sm text-destructive">{getErrorMessage(createColumn.error)}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewColumnOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newColumnTitle.trim() || createColumn.isPending}
              onClick={() =>
                createColumn.mutate(
                  { title: newColumnTitle.trim(), status: newColumnStatus },
                  {
                    onSuccess: () => {
                      setNewColumnOpen(false);
                      setNewColumnTitle("");
                    },
                  },
                )
              }
            >
              {createColumn.isPending ? <Spinner /> : null}
              Add column
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteColumnTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteColumnTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete column</DialogTitle>
            <DialogDescription>
              Issues in “{deleteColumnTarget?.title}” will move to the column you choose.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Move issues to">
            <Select value={deleteColumnMoveTo} onValueChange={setDeleteColumnMoveTo}>
              <SelectTrigger>
                <SelectValue placeholder="Select column" />
              </SelectTrigger>
              <SelectContent>
                {columns
                  .filter((c) => c.id !== deleteColumnTarget?.id)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </FormField>
          {deleteColumn.isError ? (
            <p className="text-sm text-destructive">{getErrorMessage(deleteColumn.error)}</p>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteColumnTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!deleteColumnMoveTo || deleteColumn.isPending}
              onClick={() =>
                deleteColumnTarget &&
                deleteColumn.mutate(
                  { columnId: deleteColumnTarget.id, targetColumnId: deleteColumnMoveTo },
                  { onSuccess: () => setDeleteColumnTarget(null) },
                )
              }
            >
              {deleteColumn.isPending ? <Spinner /> : null}
              Delete column
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteBoardOpen}
        onOpenChange={setDeleteBoardOpen}
        title="Delete board"
        description={`Delete "${board?.name ?? "this board"}"? Its columns will be removed; issues on the board will be kept but unassigned from it.`}
        confirmLabel="Delete board"
        loading={deleteBoard.isPending}
        onConfirm={async () => {
          if (!board) return;
          await deleteBoard.mutateAsync(board.id);
          setSelectedBoardId("");
          setDeleteBoardOpen(false);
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
    </div>
  );
}
