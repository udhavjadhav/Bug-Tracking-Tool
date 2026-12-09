import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderKanban, History, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { Issue, PaginatedResponse, Project, Workspace } from "@frugal/shared-types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { IssueTypeIcon, Spinner, StatusBadge } from "@/components/shared";
import { getData } from "@/lib/apiClient";
import { getRecentIssues, recordRecentIssue, type RecentIssueRef } from "@/lib/recentIssues";
import { cn, getInitials } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

function ResultHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

type SearchItem =
  | { kind: "issue"; issue: Issue }
  | { kind: "project"; project: Project }
  | { kind: "workspace"; workspace: Workspace }
  | { kind: "recent"; recent: RecentIssueRef };

export function GlobalSearch() {
  const navigate = useNavigate();
  const setWorkspaceId = useUiStore((s) => s.setWorkspaceId);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [recents, setRecents] = React.useState<RecentIssueRef[]>([]);
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    if (open) {
      setRecents(getRecentIssues());
      setActiveIndex(0);
    }
  }, [open]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [debounced]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const enabled = debounced.length >= 2;

  const issuesQuery = useQuery({
    queryKey: ["search-issues", debounced],
    queryFn: () =>
      getData<PaginatedResponse<Issue>>(`/issues?search=${encodeURIComponent(debounced)}&limit=10`),
    enabled,
  });
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getData<Project[]>("/projects"),
    enabled,
  });
  const workspacesQuery = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => getData<Workspace[]>("/workspaces"),
    enabled,
  });

  const needle = debounced.toLowerCase();
  const projects = (projectsQuery.data ?? []).filter(
    (p) => p.name.toLowerCase().includes(needle) || p.key.toLowerCase().includes(needle),
  );
  const workspaces = (workspacesQuery.data ?? []).filter((w) =>
    w.name.toLowerCase().includes(needle),
  );
  const issues = issuesQuery.data?.items ?? [];
  const isLoading =
    issuesQuery.isFetching || projectsQuery.isFetching || workspacesQuery.isFetching;

  const items: SearchItem[] = enabled
    ? [
        ...issues.map((issue): SearchItem => ({ kind: "issue", issue })),
        ...projects.map((project): SearchItem => ({ kind: "project", project })),
        ...workspaces.map((workspace): SearchItem => ({ kind: "workspace", workspace })),
      ]
    : recents.map((recent): SearchItem => ({ kind: "recent", recent }));

  const clampedActive = items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1);

  function activate(item: SearchItem) {
    setOpen(false);
    setQuery("");
    if (item.kind === "issue") {
      recordRecentIssue(item.issue);
      navigate(`/issues/${item.issue.id}`);
    } else if (item.kind === "recent") {
      navigate(`/issues/${item.recent.id}`);
    } else if (item.kind === "project") {
      navigate(`/boards?projectId=${item.project.id}`);
    } else {
      setWorkspaceId(item.workspace.id);
      navigate("/");
    }
  }

  function onInputKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[clampedActive];
      if (item) activate(item);
    }
  }

  React.useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-search-index="${clampedActive}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [clampedActive]);

  let flatIndex = -1;
  const nextIndex = () => {
    flatIndex += 1;
    return flatIndex;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-md items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <Search className="size-4 shrink-0" />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="pointer-events-none hidden items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium sm:flex">
          ⌘K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[12%] max-w-xl translate-y-0 p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Global search</DialogTitle>
            <DialogDescription>
              Search issues, projects and workspaces. Use arrow keys and Enter to navigate.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Search issues, projects, workspaces…"
              className="h-12 border-0 px-0 shadow-none focus-visible:ring-0"
            />
            {isLoading ? <Spinner className="text-muted-foreground" /> : null}
          </div>

          <div ref={listRef} className="max-h-[50vh] overflow-y-auto px-2 pb-3">
            {!enabled ? (
              recents.length > 0 ? (
                <div>
                  <ResultHeading>Recently viewed</ResultHeading>
                  {recents.map((recent) => {
                    const index = nextIndex();
                    return (
                      <button
                        key={recent.id}
                        type="button"
                        data-search-index={index}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => activate({ kind: "recent", recent })}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                          index === clampedActive && "bg-accent",
                        )}
                      >
                        <History className="size-4 shrink-0 text-muted-foreground" />
                        <IssueTypeIcon type={recent.type} className="size-3.5" />
                        <span className="text-xs font-medium text-muted-foreground">
                          {recent.issueKey}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{recent.title}</span>
                        <StatusBadge status={recent.status} />
                      </button>
                    );
                  })}
                  <p className="px-2 pt-3 text-center text-xs text-muted-foreground">
                    Type at least 2 characters to search everywhere. ↑↓ + Enter to navigate.
                  </p>
                </div>
              ) : (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to search across your workspace.
                </p>
              )
            ) : items.length === 0 && !isLoading ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                No results for “{debounced}”.
              </p>
            ) : (
              <>
                {issues.length > 0 ? (
                  <div>
                    <ResultHeading>Issues</ResultHeading>
                    {issues.map((issue) => {
                      const index = nextIndex();
                      return (
                        <button
                          key={issue.id}
                          type="button"
                          data-search-index={index}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activate({ kind: "issue", issue })}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                            index === clampedActive && "bg-accent",
                          )}
                        >
                          <IssueTypeIcon type={issue.type} />
                          <span className="text-xs font-medium text-muted-foreground">
                            {issue.issueKey}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                          <StatusBadge status={issue.status} />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {projects.length > 0 ? (
                  <div>
                    <ResultHeading>Projects</ResultHeading>
                    {projects.map((project) => {
                      const index = nextIndex();
                      return (
                        <button
                          key={project.id}
                          type="button"
                          data-search-index={index}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activate({ kind: "project", project })}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                            index === clampedActive && "bg-accent",
                          )}
                        >
                          <FolderKanban className="size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">{project.name}</span>
                          <span className="text-xs text-muted-foreground">{project.key}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {workspaces.length > 0 ? (
                  <div>
                    <ResultHeading>Workspaces</ResultHeading>
                    {workspaces.map((workspace) => {
                      const index = nextIndex();
                      return (
                        <button
                          key={workspace.id}
                          type="button"
                          data-search-index={index}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activate({ kind: "workspace", workspace })}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                            index === clampedActive && "bg-accent",
                          )}
                        >
                          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-semibold">
                            {getInitials(workspace.name)}
                          </span>
                          <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
