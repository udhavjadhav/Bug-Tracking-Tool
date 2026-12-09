import * as React from "react";
import {
  CalendarDays,
  Globe,
  Layers,
  List,
  Rows3,
  SquareKanban,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/features/projects/hooks";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

export type ProjectTabKey = "summary" | "backlog" | "board" | "calendar" | "list" | "timeline";

interface ProjectTab {
  key: ProjectTabKey;
  label: string;
  icon: LucideIcon;
  to: string;
}

/**
 * Project header (breadcrumb, title, actions) + tab bar shown on every
 * project-scoped page so navigation tabs persist when switching views.
 */
export function ProjectTabs({
  projectId,
  active,
  actions,
}: {
  projectId?: string;
  active: ProjectTabKey;
  actions?: React.ReactNode;
}) {
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const projects = projectsQuery.data ?? [];
  const resolvedId = projectId || projects[0]?.id || "";
  const project = projects.find((p) => p.id === resolvedId);

  if (!resolvedId) return null;

  const tabs: ProjectTab[] = [
    { key: "summary", label: "Summary", icon: Globe, to: `/projects/${resolvedId}` },
    { key: "backlog", label: "Backlog", icon: Layers, to: `/backlog?projectId=${resolvedId}` },
    { key: "board", label: "Board", icon: SquareKanban, to: `/boards?projectId=${resolvedId}` },
    { key: "calendar", label: "Calendar", icon: CalendarDays, to: "/calendar" },
    { key: "list", label: "List", icon: List, to: "/issues" },
    { key: "timeline", label: "Timeline", icon: Rows3, to: "/timeline" },
  ];

  return (
    <div className="mb-4">
      <p className="text-xs text-muted-foreground">Spaces /</p>
      <div className="mt-1 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
          {project?.key?.slice(0, 2) ?? "P"}
        </span>
        <h1 className="text-lg font-semibold tracking-tight">{project?.name ?? "Project"}</h1>
        <Button variant="ghost" size="icon" className="size-7 text-neutral-500" asChild>
          <Link to="/teams" aria-label="Team members">
            <Users className="size-4" />
          </Link>
        </Button>
        {actions}
      </div>
      <nav className="mt-2 flex items-center gap-1 overflow-x-auto border-b" aria-label="Project">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            to={tab.to}
            className={cn(
              "flex items-center gap-1.5 whitespace-nowrap px-2.5 py-2 text-sm text-neutral-600 transition-colors hover:text-neutral-900",
              active === tab.key &&
                "-mb-px border-b-2 border-blue-600 font-medium text-blue-700 hover:text-blue-700",
            )}
          >
            <tab.icon className="size-4" />
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
