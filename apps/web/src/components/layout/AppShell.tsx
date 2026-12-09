import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  FolderKanban,
  LayoutDashboard,
  Layers,
  ListChecks,
  Menu,
  PanelLeft,
  Plus,
  Rows3,
  Settings,
  SquareKanban,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import type { AppNotification } from "@frugal/shared-types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { UserMenu } from "@/components/layout/UserMenu";
import { WorkspaceSwitcher } from "@/components/layout/WorkspaceSwitcher";
import { getData } from "@/lib/apiClient";
import { connectSocket, disconnectSocket, getSocket, joinWorkspaceRoom } from "@/lib/socket";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_SECTIONS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    heading: "Work",
    items: [
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/backlog", label: "Backlog", icon: Layers },
      { to: "/boards", label: "Boards", icon: SquareKanban },
      { to: "/issues", label: "Issues", icon: ListChecks },
      { to: "/sprints", label: "Sprints", icon: CalendarRange },
      { to: "/calendar", label: "Calendar", icon: CalendarDays },
      { to: "/timeline", label: "Timeline", icon: Rows3 },
    ],
  },
  {
    heading: "Team",
    items: [
      { to: "/teams", label: "Members", icon: Users },
      { to: "/reports", label: "Reports", icon: BarChart3 },
    ],
  },
];

function SidebarContent({
  collapsed = false,
  unreadCount = 0,
  onNavigate,
}: {
  collapsed?: boolean;
  unreadCount?: number;
  onNavigate?: () => void;
}) {
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  function handleNavigate() {
    onNavigate?.();
    setMobileNavOpen(false);
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground",
      isActive ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground",
      collapsed && "justify-center px-0",
    );

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 items-center gap-2 border-b px-3",
          collapsed && "justify-center px-0",
        )}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Zap className="size-4" />
        </span>
        {!collapsed ? <span className="text-sm font-semibold tracking-tight">Frugal</span> : null}
      </div>

      <div className="border-b p-2">
        <WorkspaceSwitcher collapsed={collapsed} />
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto p-2">
        {NAV_SECTIONS.map((section) => (
          <div key={section.heading}>
            {!collapsed ? (
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {section.heading}
              </p>
            ) : null}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  onClick={handleNavigate}
                  className={linkClass}
                >
                  <item.icon className="size-4 shrink-0" />
                  {!collapsed ? <span>{item.label}</span> : null}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-0.5 border-t p-2">
        <NavLink
          to="/notifications"
          title={collapsed ? "Notifications" : undefined}
          onClick={handleNavigate}
          className={linkClass}
        >
          <span className="relative shrink-0">
            <Bell className="size-4" />
            {unreadCount > 0 ? (
              <span className="absolute -right-1.5 -top-1.5 flex size-3.5 items-center justify-center rounded-full bg-destructive text-[9px] font-semibold text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </span>
          {!collapsed ? <span>Notifications</span> : null}
        </NavLink>
        <NavLink
          to="/settings"
          title={collapsed ? "Settings" : undefined}
          onClick={handleNavigate}
          className={linkClass}
        >
          <Settings className="size-4 shrink-0" />
          {!collapsed ? <span>Settings</span> : null}
        </NavLink>
      </div>
    </div>
  );
}

export function AppShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const workspaceId = useUiStore((s) => s.workspaceId);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => getData<AppNotification[]>("/notifications?limit=50"),
    enabled: Boolean(accessToken),
  });
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  React.useEffect(() => {
    if (!accessToken) return;
    const socket = connectSocket(accessToken);
    const onNotification = () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    };
    const onIssueEvent = () => {
      void queryClient.invalidateQueries({ queryKey: ["issues"] });
      void queryClient.invalidateQueries({ queryKey: ["board-issues"] });
      void queryClient.invalidateQueries({ queryKey: ["issue"] });
      void queryClient.invalidateQueries({ queryKey: ["subtasks"] });
    };
    const onComment = (payload: { issueId?: string }) => {
      if (payload?.issueId) {
        void queryClient.invalidateQueries({ queryKey: ["comments", payload.issueId] });
        void queryClient.invalidateQueries({ queryKey: ["activity", payload.issueId] });
      }
    };
    const onSprint = () => {
      void queryClient.invalidateQueries({ queryKey: ["sprints"] });
      void queryClient.invalidateQueries({ queryKey: ["sprint-report"] });
    };
    socket.on("notification:created", onNotification);
    socket.on("issue:created", onIssueEvent);
    socket.on("issue:updated", onIssueEvent);
    socket.on("issue:moved", onIssueEvent);
    socket.on("issue:deleted", onIssueEvent);
    socket.on("comment:added", onComment);
    socket.on("sprint:updated", onSprint);
    return () => {
      socket.off("notification:created", onNotification);
      socket.off("issue:created", onIssueEvent);
      socket.off("issue:updated", onIssueEvent);
      socket.off("issue:moved", onIssueEvent);
      socket.off("issue:deleted", onIssueEvent);
      socket.off("comment:added", onComment);
      socket.off("sprint:updated", onSprint);
      disconnectSocket();
    };
  }, [accessToken, queryClient]);

  // Keep the socket reference reachable for tree-shaken builds / debugging.
  React.useEffect(() => {
    if (workspaceId) joinWorkspaceRoom(workspaceId);
  }, [workspaceId]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable),
      );
      if (event.altKey && !isTyping) {
        const routes: Record<string, string> = {
          "1": "/",
          "2": "/backlog",
          "3": "/boards",
          "4": "/issues",
          "5": "/sprints",
          "6": "/reports",
        };
        const dest = routes[event.key];
        if (dest) {
          event.preventDefault();
          navigate(dest);
        }
        return;
      }
      if (!isTyping && event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  void getSocket;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r bg-card/40 transition-[width] duration-200 lg:flex lg:flex-col",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <SidebarContent collapsed={collapsed} unreadCount={unreadCount} />
      </aside>

      {/* Mobile sidebar */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 animate-fade-in"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 border-r bg-background animate-fade-in">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-2 top-3 rounded-md p-1.5 hover:bg-accent"
            >
              <X className="size-4" />
            </button>
            <SidebarContent unreadCount={unreadCount} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 md:px-4">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            aria-label="Toggle sidebar"
            onClick={toggleSidebar}
          >
            <PanelLeft className="size-4" />
          </Button>

          <div className="min-w-0 flex-1">
            <GlobalSearch />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="shrink-0">
                <Plus className="size-4" />
                <span className="hidden sm:inline">New</span>
                <ChevronDown className="size-3.5 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => navigate("/projects?create=1")}>
                <FolderKanban className="size-4" />
                Project
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/issues?create=1")}>
                <ListChecks className="size-4" />
                Issue
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/sprints?create=1")}>
                <CalendarRange className="size-4" />
                Sprint
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="icon"
            className="relative shrink-0"
            aria-label="Notifications"
            onClick={() => navigate("/notifications")}
          >
            <Bell className="size-4" />
            {unreadCount > 0 ? (
              <span className="absolute right-1 top-1 flex size-3.5 items-center justify-center rounded-full bg-destructive text-[9px] font-semibold text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Button>

          <UserMenu />
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>

        <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Keyboard shortcuts</DialogTitle>
              <DialogDescription>Move faster without the mouse.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 text-sm">
              {[
                ["Ctrl / ⌘ + K", "Global search"],
                ["Alt + 1", "Dashboard"],
                ["Alt + 2", "Backlog"],
                ["Alt + 3", "Boards"],
                ["Alt + 4", "Issues"],
                ["Alt + 5", "Sprints"],
                ["Alt + 6", "Reports"],
                ["?", "This help"],
              ].map(([keys, label]) => (
                <div key={label} className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">{label}</span>
                  <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium">
                    {keys}
                  </kbd>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
