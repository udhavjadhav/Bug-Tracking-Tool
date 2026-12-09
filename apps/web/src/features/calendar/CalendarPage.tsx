import * as React from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, ChevronLeft, ChevronRight, ListFilter, Search, X } from "lucide-react";
import type { Issue } from "@frugal/shared-types";
import { ISSUE_PRIORITIES } from "@frugal/shared-types";
import { Button } from "@/components/ui/button";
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
  IssueTypeIcon,
  LoadingState,
  PageHeader,
  StatusBadge,
  UserAvatar,
} from "@/components/shared";
import { PRIORITY_ICONS, TYPE_ICONS } from "@/features/boards/IssueCard";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { useIssues, useUpdateIssueById } from "@/features/issues/hooks";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { getErrorMessage } from "@/lib/apiClient";
import { cn, formatDate } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PRIORITY_DOT: Record<Issue["priority"], string> = {
  lowest: "bg-slate-400",
  low: "bg-sky-500",
  medium: "bg-amber-500",
  high: "bg-orange-500",
  highest: "bg-red-500",
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function mondayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

function UnscheduledCard({ issue, onOpen }: { issue: Issue; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: issue.id,
    data: { issue, unscheduled: true },
  });
  const TypeIcon = TYPE_ICONS[issue.type];
  const PriorityIcon = PRIORITY_ICONS[issue.priority];

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(issue.id)}
      className={cn(
        "cursor-grab rounded-lg border border-neutral-200 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-all hover:border-neutral-300 active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm leading-snug text-neutral-800 line-clamp-2">
          {issue.title}
        </p>
        <UserAvatar
          user={issue.assignee ?? null}
          name={issue.assignee?.name}
          className="size-6 shrink-0"
        />
      </div>
      {issue.startDate ? (
        <div className="mt-1.5">
          <p className="text-[11px] text-neutral-500">Start date</p>
          <span className="mt-0.5 inline-block rounded border border-neutral-200 bg-neutral-50 px-1.5 py-px text-[11px] font-medium text-neutral-700">
            {formatDate(issue.startDate)}
          </span>
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-1.5">
        <TypeIcon.icon className={cn("size-4 shrink-0", TypeIcon.className)} />
        <span className="text-xs font-medium text-neutral-500">{issue.issueKey}</span>
        <span className="flex-1" />
        <StatusBadge status={issue.status} />
        <PriorityIcon.icon className={cn("size-4 shrink-0", PriorityIcon.className)} />
      </div>
    </div>
  );
}

function DayCell({
  date,
  inMonth,
  isToday,
  isSelected,
  issues,
  onSelect,
  onOpen,
}: {
  date: Date;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  issues: Issue[];
  onSelect: (key: string) => void;
  onOpen: (id: string) => void;
}) {
  const key = dayKey(date);
  const { setNodeRef, isOver } = useDroppable({ id: `day:${key}`, data: { dateKey: key } });

  return (
    <div
      ref={setNodeRef}
      onClick={() => onSelect(key)}
      className={cn(
        "min-h-24 cursor-pointer border-b border-r p-1.5 align-top transition-colors hover:bg-accent/50 [&:nth-child(7n)]:border-r-0",
        !inMonth && "bg-muted/20 text-muted-foreground",
        isSelected && "bg-accent",
        isOver && "bg-blue-50 dark:bg-blue-950/40",
      )}
    >
      <span
        className={cn(
          "mb-1 inline-flex size-5 items-center justify-center rounded-full text-[11px] font-medium",
          isToday && "bg-blue-600 font-semibold text-white",
        )}
      >
        {date.getDate()}
      </span>
      <span className="block space-y-0.5">
        {issues.slice(0, 3).map((issue) => (
          <button
            key={issue.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(issue.id);
            }}
            className="flex w-full items-center gap-1 truncate rounded bg-background px-1 py-px text-left text-[10px] font-medium shadow-sm hover:bg-accent"
            title={`${issue.issueKey} — ${issue.title}`}
          >
            <span className={cn("size-1.5 shrink-0 rounded-full", PRIORITY_DOT[issue.priority])} />
            <span className="truncate">{issue.issueKey}</span>
          </button>
        ))}
        {issues.length > 3 ? (
          <span className="block px-1 text-[10px] text-muted-foreground">
            +{issues.length - 3} more
          </span>
        ) : null}
      </span>
    </div>
  );
}

export function CalendarPage() {
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const membersQuery = useWorkspaceMembers(workspaceId);
  const [projectFilter, setProjectFilter] = React.useState("all");
  const [assigneeFilter, setAssigneeFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [showFilters, setShowFilters] = React.useState(false);
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [panelSearch, setPanelSearch] = React.useState("");
  const [panelSort, setPanelSort] = React.useState<"recent" | "priority" | "title">("recent");
  const [view, setView] = React.useState<"month" | "week">("month");

  const issuesQuery = useIssues({
    projectId: projectFilter !== "all" ? projectFilter : undefined,
    limit: 100,
  });
  const updateIssueById = useUpdateIssueById();

  const today = React.useMemo(() => new Date(), []);
  const [cursor, setCursor] = React.useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [selectedDay, setSelectedDay] = React.useState<string>(() => dayKey(new Date()));
  const [selectedIssueId, setSelectedIssueId] = React.useState<string | null>(null);
  const [activeIssue, setActiveIssue] = React.useState<Issue | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const allIssues = issuesQuery.data?.items ?? [];

  const filtered = React.useMemo(() => {
    const needle = search.trim().toLowerCase();
    return allIssues.filter((issue) => {
      if (assigneeFilter !== "all" && issue.assigneeId !== assigneeFilter) return false;
      if (needle && !`${issue.issueKey} ${issue.title}`.toLowerCase().includes(needle))
        return false;
      return true;
    });
  }, [allIssues, search, assigneeFilter]);

  const issuesByDay = React.useMemo(() => {
    const map = new Map<string, Issue[]>();
    for (const issue of filtered) {
      const raw = issue.dueDate ?? issue.startDate;
      if (!raw) continue;
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) continue;
      const key = dayKey(date);
      const list = map.get(key) ?? [];
      list.push(issue);
      map.set(key, list);
    }
    return map;
  }, [filtered]);

  const unscheduled = React.useMemo(() => {
    const list = filtered.filter((issue) => !issue.dueDate);
    const needle = panelSearch.trim().toLowerCase();
    const searched = needle
      ? list.filter((i) => `${i.issueKey} ${i.title}`.toLowerCase().includes(needle))
      : list;
    const priorityRank = (p: Issue["priority"]) => ISSUE_PRIORITIES.indexOf(p);
    return [...searched].sort((a, b) => {
      if (panelSort === "priority") return priorityRank(b.priority) - priorityRank(a.priority);
      if (panelSort === "title") return a.title.localeCompare(b.title);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [filtered, panelSearch, panelSort]);

  const cells = React.useMemo(() => {
    if (view === "week") {
      const monday = mondayOf(new Date(selectedDay));
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return d;
      });
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = mondayOf(first);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor, view, selectedDay]);

  const monthLabel =
    view === "week"
      ? `${formatDate(cells[0].toISOString())} – ${formatDate(cells[6].toISOString())}`
      : cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const todayKey = dayKey(today);
  const selectedIssues = issuesByDay.get(selectedDay) ?? [];

  function shift(delta: number) {
    if (view === "week") {
      const base = new Date(selectedDay);
      base.setDate(base.getDate() + delta * 7);
      setSelectedDay(dayKey(base));
      setCursor(new Date(base.getFullYear(), base.getMonth(), 1));
    } else {
      setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    }
  }

  function handleDragStart(event: DragStartEvent) {
    const issue = event.active.data.current?.issue as Issue | undefined;
    setActiveIssue(issue ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const dragged = activeIssue;
    setActiveIssue(null);
    if (!dragged || !event.over) return;
    const overId = String(event.over.id);
    if (!overId.startsWith("day:")) return;
    const dateKey = overId.slice("day:".length);
    updateIssueById.mutate({
      issueId: dragged.id,
      values: { dueDate: `${dateKey}T12:00:00.000Z` },
    });
  }

  const members = membersQuery.data ?? [];

  return (
    <div className="p-4 md:p-6">
      <ProjectTabs
        projectId={projectFilter !== "all" ? projectFilter : undefined}
        active="calendar"
      />
      <PageHeader
        title="Calendar"
        description="Issues by due date. Drag unscheduled work onto a day to schedule it."
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search calendar"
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
          <ListFilter className="size-4" />
          Filter
        </Button>

        <span className="flex-1" />

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const now = new Date();
            setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            setSelectedDay(dayKey(now));
          }}
        >
          Today
        </Button>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Previous"
            onClick={() => shift(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-44 text-center text-sm font-medium">{monthLabel}</span>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Next"
            onClick={() => shift(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <Select value={view} onValueChange={(v) => setView(v as "month" | "week")}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="month">Month</SelectItem>
            <SelectItem value="week">Week</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={panelOpen ? "default" : "outline"}
          size="icon"
          className="size-8"
          aria-label="Toggle unscheduled panel"
          title="Unscheduled work"
          onClick={() => setPanelOpen((v) => !v)}
        >
          <CalendarDays className="size-4" />
        </Button>
      </div>

      {showFilters ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {(projectsQuery.data ?? []).map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name} ({project.key})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All assignees" />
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

      {issuesQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : issuesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(issuesQuery.error)}
          onRetry={() => void issuesQuery.refetch()}
        />
      ) : (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1 space-y-4">
              <div className="overflow-hidden rounded-lg border">
                <div className="grid grid-cols-7 border-b bg-muted/40">
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="px-2 py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {day}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {cells.map((date) => (
                    <DayCell
                      key={dayKey(date)}
                      date={date}
                      inMonth={view === "week" || date.getMonth() === cursor.getMonth()}
                      isToday={dayKey(date) === todayKey}
                      isSelected={dayKey(date) === selectedDay}
                      issues={issuesByDay.get(dayKey(date)) ?? []}
                      onSelect={setSelectedDay}
                      onOpen={setSelectedIssueId}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-lg border">
                <div className="border-b px-4 py-2.5">
                  <h3 className="text-sm font-semibold">
                    {formatDate(selectedDay)} · {selectedIssues.length} issue
                    {selectedIssues.length === 1 ? "" : "s"}
                  </h3>
                </div>
                <div className="divide-y">
                  {selectedIssues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => setSelectedIssueId(issue.id)}
                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-accent"
                    >
                      <IssueTypeIcon type={issue.type} className="size-3.5" />
                      <span className="text-xs font-medium text-muted-foreground">
                        {issue.issueKey}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                      <StatusBadge status={issue.status} />
                    </button>
                  ))}
                  {selectedIssues.length === 0 ? (
                    <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                      <CalendarDays className="size-4" /> Nothing scheduled for this day.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {panelOpen ? (
              <aside className="hidden w-80 shrink-0 rounded-lg border bg-neutral-50 p-3 lg:block">
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="text-base font-semibold">Unscheduled work</h3>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label="Close panel"
                    onClick={() => setPanelOpen(false)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
                <p className="mb-3 text-sm text-muted-foreground">
                  Drag each work item onto the calendar to set a due date for the work.
                </p>
                <Input
                  value={panelSearch}
                  onChange={(e) => setPanelSearch(e.target.value)}
                  placeholder="Search unscheduled items"
                  className="mb-2 bg-white"
                />
                <div className="mb-2 flex items-center justify-between">
                  <Select
                    value={panelSort}
                    onValueChange={(v) => setPanelSort(v as "recent" | "priority" | "title")}
                  >
                    <SelectTrigger className="h-8 w-36 bg-white text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Most recent</SelectItem>
                      <SelectItem value="priority">Priority</SelectItem>
                      <SelectItem value="title">Title A–Z</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-xs text-muted-foreground">
                    {unscheduled.length} item{unscheduled.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-0.5">
                  {unscheduled.map((issue) => (
                    <UnscheduledCard key={issue.id} issue={issue} onOpen={setSelectedIssueId} />
                  ))}
                  {unscheduled.length === 0 ? (
                    <EmptyState
                      icon={CalendarDays}
                      title="All scheduled"
                      description="Every visible issue has a due date."
                    />
                  ) : null}
                </div>
              </aside>
            ) : null}
          </div>

          <DragOverlay>
            {activeIssue ? (
              <div className="w-72 rotate-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-lg">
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
    </div>
  );
}
