import { useEffect, useState } from "react";
import {
  BookmarkPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ListChecks,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { Issue, IssuePriority, IssueStatus } from "@frugal/shared-types";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  UserAvatar,
} from "@/components/shared";
import { PRIORITY_ICONS, TYPE_ICONS } from "@/features/boards/IssueCard";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { IssueFormDialog } from "@/features/issues/IssueFormDialog";
import {
  useDeleteIssue,
  useIssues,
  useSprints,
  useSubtasks,
  useUpdateIssueById,
} from "@/features/issues/hooks";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { getErrorMessage } from "@/lib/apiClient";
import {
  deleteSavedFilter,
  getSavedFilters,
  saveFilter,
  type IssueFilterSet,
  type SavedFilter,
} from "@/lib/savedFilters";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const PAGE_LIMIT = 20;

const STATUS_PILL: Record<IssueStatus, string> = {
  backlog: "bg-neutral-200 text-neutral-700 hover:bg-neutral-200",
  todo: "bg-neutral-100 text-neutral-700 border border-neutral-200 hover:bg-neutral-100",
  "in-progress": "bg-blue-100 text-blue-800 hover:bg-blue-100",
  "in-review": "bg-violet-100 text-violet-800 hover:bg-violet-100",
  done: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
};

type GroupBy = "none" | "status" | "assignee" | "priority" | "type";

function groupLabel(issue: Issue, groupBy: GroupBy): string {
  if (groupBy === "status") return ISSUE_STATUS_LABELS[issue.status];
  if (groupBy === "priority") return ISSUE_PRIORITY_LABELS[issue.priority];
  if (groupBy === "type") return issue.type;
  if (groupBy === "assignee") return issue.assignee?.name ?? "Unassigned";
  return "Work";
}

function SubtaskRows({
  parentId,
  onOpen,
}: {
  parentId: string;
  onOpen: (issueId: string) => void;
}) {
  const subtasksQuery = useSubtasks(parentId);
  if (subtasksQuery.isLoading) {
    return (
      <TableRow>
        <TableCell colSpan={9} className="py-2 pl-14 text-xs text-muted-foreground">
          Loading subtasks…
        </TableCell>
      </TableRow>
    );
  }
  const subtasks = subtasksQuery.data ?? [];
  if (subtasks.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={9} className="py-2 pl-14 text-xs text-muted-foreground">
          No subtasks yet.
        </TableCell>
      </TableRow>
    );
  }
  return (
    <>
      {subtasks.map((subtask) => {
        const TypeIcon = TYPE_ICONS[subtask.type];
        const PriorityIcon = PRIORITY_ICONS[subtask.priority];
        return (
          <TableRow key={subtask.id} className="bg-muted/30 hover:bg-muted/50">
            <TableCell />
            <TableCell />
            <TableCell>
              <button
                type="button"
                onClick={() => onOpen(subtask.id)}
                className="flex items-center gap-1.5 font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                <TypeIcon.icon className={cn("size-4", TypeIcon.className)} />
                {subtask.issueKey}
              </button>
            </TableCell>
            <TableCell className="max-w-md">
              <span className="block truncate pl-4">{subtask.title}</span>
            </TableCell>
            <TableCell>
              {subtask.assignee ? (
                <span className="flex items-center gap-1.5">
                  <UserAvatar
                    user={subtask.assignee}
                    name={subtask.assignee.name}
                    className="size-6"
                  />
                  <span className="truncate text-sm">{subtask.assignee.name}</span>
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">Unassigned</span>
              )}
            </TableCell>
            <TableCell>
              {subtask.reporter ? (
                <span className="flex items-center gap-1.5">
                  <UserAvatar
                    user={subtask.reporter}
                    name={subtask.reporter.name}
                    className="size-6"
                  />
                  <span className="truncate text-sm">{subtask.reporter.name}</span>
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-1.5 text-sm">
                <PriorityIcon.icon className={cn("size-4", PriorityIcon.className)} />
                {ISSUE_PRIORITY_LABELS[subtask.priority]}
              </span>
            </TableCell>
            <TableCell>
              <span className="text-sm text-muted-foreground">{formatDate(subtask.dueDate)}</span>
            </TableCell>
            <TableCell />
          </TableRow>
        );
      })}
    </>
  );
}

export function IssuesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const me = useAuthStore((s) => s.user);
  const workspaceId = useUiStore((s) => s.workspaceId);
  const membersQuery = useWorkspaceMembers(workspaceId);
  const sprintsQuery = useSprints(null);
  const projectsQuery = useProjects(workspaceId);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [sprintFilter, setSprintFilter] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupBy>("none");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() => getSavedFilters());
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [subtaskPreset, setSubtaskPreset] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkPriority, setBulkPriority] = useState<string>("highest");

  const updateIssueById = useUpdateIssueById();
  const deleteIssue = useDeleteIssue();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    typeFilter,
    assigneeFilter,
    sprintFilter,
    overdueOnly,
    mineOnly,
  ]);

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const issuesQuery = useIssues({
    search: debouncedSearch || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    priority: priorityFilter !== "all" ? priorityFilter : undefined,
    type: typeFilter !== "all" ? typeFilter : undefined,
    assigneeId: mineOnly ? me?.id : assigneeFilter !== "all" ? assigneeFilter : undefined,
    sprintId: sprintFilter !== "all" ? sprintFilter : undefined,
    overdue: overdueOnly ? "true" : undefined,
    page,
    limit: PAGE_LIMIT,
  });

  const data = issuesQuery.data;
  const issues = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const sprintNameById = new Map((sprintsQuery.data ?? []).map((s) => [s.id, s.name]));
  const hasFilters =
    debouncedSearch !== "" ||
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    typeFilter !== "all" ||
    assigneeFilter !== "all" ||
    sprintFilter !== "all" ||
    overdueOnly ||
    mineOnly;

  const groups = (() => {
    if (groupBy === "none") return [{ key: "Work", issues }];
    const map = new Map<string, Issue[]>();
    for (const issue of issues) {
      const key = groupLabel(issue, groupBy);
      const list = map.get(key) ?? [];
      list.push(issue);
      map.set(key, list);
    }
    return [...map.entries()].map(([key, list]) => ({ key, issues: list }));
  })();

  const allPageSelected = issues.length > 0 && issues.every((i) => selected.has(i.id));

  function toggleSelect(issueId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  }

  function toggleSelectPage() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allPageSelected) issues.forEach((i) => next.delete(i.id));
      else issues.forEach((i) => next.add(i.id));
      return next;
    });
  }

  function toggleExpanded(issueId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  }

  function toggleGroup(key: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function currentFilterSet(): IssueFilterSet {
    return {
      search: debouncedSearch,
      status: statusFilter,
      priority: priorityFilter,
      type: typeFilter,
      assigneeId: assigneeFilter,
      sprintId: sprintFilter,
      overdueOnly,
      mineOnly,
    };
  }

  function applyFilterSet(filters: IssueFilterSet) {
    setSearchInput(filters.search);
    setDebouncedSearch(filters.search);
    setStatusFilter(filters.status);
    setPriorityFilter(filters.priority);
    setTypeFilter(filters.type);
    setAssigneeFilter(filters.assigneeId);
    setSprintFilter(filters.sprintId);
    setOverdueOnly(filters.overdueOnly);
    setMineOnly(filters.mineOnly);
  }

  function handleSaveFilter() {
    const name = saveName.trim();
    if (!name) return;
    setSavedFilters(saveFilter(name, currentFilterSet()));
    setSaveName("");
    setSaveOpen(false);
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

  async function applyBulkDelete() {
    await Promise.all([...selected].map((issueId) => deleteIssue.mutateAsync(issueId)));
    setSelected(new Set());
    setBulkDeleteOpen(false);
  }

  function renderIssueRow(issue: Issue) {
    const TypeIcon = TYPE_ICONS[issue.type];
    const PriorityIcon = PRIORITY_ICONS[issue.priority];
    const overdue =
      issue.dueDate && issue.status !== "done" && new Date(issue.dueDate).getTime() < Date.now();
    const isExpanded = expanded.has(issue.id);
    return (
      <>
        <TableRow
          key={issue.id}
          className="group cursor-pointer"
          onClick={() => setSelectedIssueId(issue.id)}
        >
          <TableCell className="w-10">
            <input
              type="checkbox"
              checked={selected.has(issue.id)}
              onChange={() => toggleSelect(issue.id)}
              onClick={(e) => e.stopPropagation()}
              className="size-4 accent-primary"
              aria-label={`Select ${issue.issueKey}`}
            />
          </TableCell>
          <TableCell className="w-8">
            <button
              type="button"
              aria-label={isExpanded ? "Collapse subtasks" : "Expand subtasks"}
              className="flex size-6 items-center justify-center rounded text-neutral-500 hover:bg-accent"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(issue.id);
              }}
            >
              {isExpanded ? (
                <ChevronDown className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
            </button>
          </TableCell>
          <TableCell className="w-36">
            <span className="flex items-center gap-1.5 font-medium text-blue-700 dark:text-blue-400">
              <TypeIcon.icon className={cn("size-4 shrink-0", TypeIcon.className)} />
              {issue.issueKey}
            </span>
          </TableCell>
          <TableCell className="max-w-md">
            <span className="flex items-center gap-1.5">
              <span className="truncate">{issue.title}</span>
              <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  aria-label="Open issue"
                  className="rounded p-0.5 text-neutral-500 hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedIssueId(issue.id);
                  }}
                >
                  <ExternalLink className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Add subtask"
                  className="rounded p-0.5 text-neutral-500 hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSubtaskPreset(issue.id);
                  }}
                >
                  <Plus className="size-3.5" />
                </button>
              </span>
            </span>
          </TableCell>
          <TableCell>
            {issue.assignee ? (
              <span className="flex items-center gap-1.5">
                <UserAvatar user={issue.assignee} name={issue.assignee.name} className="size-6" />
                <span className="truncate text-sm">{issue.assignee.name}</span>
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">Unassigned</span>
            )}
          </TableCell>
          <TableCell>
            {issue.reporter ? (
              <span className="flex items-center gap-1.5">
                <UserAvatar user={issue.reporter} name={issue.reporter.name} className="size-6" />
                <span className="truncate text-sm">{issue.reporter.name}</span>
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </TableCell>
          <TableCell>
            <span className="flex items-center gap-1.5 text-sm">
              <PriorityIcon.icon className={cn("size-4", PriorityIcon.className)} />
              {ISSUE_PRIORITY_LABELS[issue.priority]}
            </span>
          </TableCell>
          <TableCell onClick={(e) => e.stopPropagation()}>
            <Select
              value={issue.status}
              onValueChange={(v) =>
                updateIssueById.mutate({ issueId: issue.id, values: { status: v as IssueStatus } })
              }
            >
              <SelectTrigger
                className={cn(
                  "h-6 w-32 rounded-full border-0 px-2 text-xs font-medium shadow-none focus:ring-0",
                  STATUS_PILL[issue.status],
                )}
              >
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
          </TableCell>
          <TableCell
            className={cn(
              "text-sm",
              overdue ? "font-medium text-destructive" : "text-muted-foreground",
            )}
          >
            {issue.dueDate ? formatDate(issue.dueDate) : "—"}
          </TableCell>
        </TableRow>
        {isExpanded ? <SubtaskRows parentId={issue.id} onOpen={setSelectedIssueId} /> : null}
      </>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <ProjectTabs projectId={projectsQuery.data?.[0]?.id} active="list" />
      <PageHeader
        title="Issues"
        description="All issues across your projects"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSaveOpen(true)}
              disabled={!hasFilters}
            >
              <BookmarkPlus className="size-4" />
              Save filter
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              New issue
            </Button>
          </div>
        }
      />

      {savedFilters.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Saved:</span>
          {savedFilters.map((saved) => (
            <span
              key={saved.id}
              className="flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1 text-xs font-medium"
            >
              <button
                type="button"
                onClick={() => applyFilterSet(saved.filters)}
                className="hover:underline"
              >
                {saved.name}
              </button>
              <button
                type="button"
                aria-label={`Delete saved filter ${saved.name}`}
                className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setSavedFilters(deleteSavedFilter(saved.id))}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search work…"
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
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter} disabled={mineOnly}>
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
        <Select value={sprintFilter} onValueChange={setSprintFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Sprint" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sprints</SelectItem>
            {(sprintsQuery.data ?? []).map((sprint) => (
              <SelectItem key={sprint.id} value={sprint.id}>
                {sprint.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={groupBy} onValueChange={(v) => setGroupBy(v as GroupBy)}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Group by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No grouping</SelectItem>
            <SelectItem value="status">Group: status</SelectItem>
            <SelectItem value="assignee">Group: assignee</SelectItem>
            <SelectItem value="priority">Group: priority</SelectItem>
            <SelectItem value="type">Group: type</SelectItem>
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="size-4 accent-primary"
          />
          Overdue only
        </label>
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={mineOnly}
            onChange={(e) => setMineOnly(e.target.checked)}
            className="size-4 accent-primary"
          />
          My issues
        </label>
      </div>

      {issuesQuery.isLoading ? (
        <LoadingState rows={6} />
      ) : issuesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(issuesQuery.error)}
          onRetry={() => void issuesQuery.refetch()}
        />
      ) : issues.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={ListChecks}
            title="No issues match your filters"
            description="Try adjusting your search or filters."
          />
        ) : (
          <EmptyState
            icon={ListChecks}
            title="No issues yet"
            description="Create your first issue to start tracking work."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Create issue
              </Button>
            }
          />
        )
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      className="size-4 accent-primary"
                      aria-label="Select all issues on this page"
                    />
                  </TableHead>
                  <TableHead className="w-8" />
                  <TableHead className="w-36">Key</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead className="w-44">Assignee</TableHead>
                  <TableHead className="w-44">Reporter</TableHead>
                  <TableHead className="w-32">Priority</TableHead>
                  <TableHead className="w-36">Status</TableHead>
                  <TableHead className="w-28">Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const collapsed = collapsedGroups.has(group.key);
                  return (
                    <>
                      <TableRow
                        key={`group-${group.key}`}
                        className="bg-muted/40 hover:bg-muted/40"
                      >
                        <TableCell colSpan={9} className="py-1.5">
                          <button
                            type="button"
                            onClick={() => toggleGroup(group.key)}
                            className="flex items-center gap-1.5 text-sm font-semibold"
                          >
                            {collapsed ? (
                              <ChevronRight className="size-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="size-4 text-muted-foreground" />
                            )}
                            {group.key}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({group.issues.length})
                            </span>
                          </button>
                        </TableCell>
                      </TableRow>
                      {!collapsed ? group.issues.map(renderIssueRow) : null}
                    </>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {total === 0
                ? "0 issues"
                : `${(page - 1) * PAGE_LIMIT + 1}–${Math.min(page * PAGE_LIMIT, total)} of ${total} issues`}
              {sprintFilter !== "all"
                ? ` · Sprint: ${sprintNameById.get(sprintFilter) ?? sprintFilter}`
                : ""}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      {selected.size > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-2.5">
            <span className="text-sm font-medium">{selected.size} selected</span>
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
            <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Save filter</DialogTitle>
            <DialogDescription>Save the current issue filters for quick access.</DialogDescription>
          </DialogHeader>
          <FormField label="Filter name">
            <Input
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="e.g. My overdue bugs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveFilter();
              }}
            />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!saveName.trim()} onClick={handleSaveFilter}>
              Save filter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <IssueFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" />
      {subtaskPreset ? (
        <IssueFormDialog
          open={Boolean(subtaskPreset)}
          onOpenChange={(open) => {
            if (!open) setSubtaskPreset(null);
          }}
          mode="create"
          preset={{ parentId: subtaskPreset, type: "subtask" }}
        />
      ) : null}
      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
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
