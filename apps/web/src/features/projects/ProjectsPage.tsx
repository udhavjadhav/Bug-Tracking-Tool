import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderKanban, MoreHorizontal, Plus, Search } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Project, ProjectStatus } from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  LoadingState,
  PageHeader,
} from "@/components/shared";
import { useWorkspaces } from "@/components/layout/WorkspaceSwitcher";
import { ProjectFormDialog } from "@/features/projects/ProjectFormDialog";
import { useDeleteProject, useProjects } from "@/features/projects/hooks";
import { getErrorMessage, patchData } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const variant = status === "active" ? "default" : status === "completed" ? "secondary" : "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const workspaceId = useUiStore((s) => s.workspaceId);
  const { data: workspaces = [] } = useWorkspaces();
  const activeWorkspace = workspaces.find((w) => w.id === workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const deleteProject = useDeleteProject();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [toDelete, setToDelete] = useState<Project | null>(null);

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const archiveProject = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ProjectStatus }) =>
      patchData<Project>(`/projects/${id}`, { status }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });

  const projects = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (projectsQuery.data ?? []).filter((project) => {
      if (statusFilter !== "all" && project.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        project.name.toLowerCase().includes(needle) ||
        project.key.toLowerCase().includes(needle) ||
        (project.description ?? "").toLowerCase().includes(needle)
      );
    });
  }, [projectsQuery.data, search, statusFilter]);

  return (
    <div className="p-4 md:p-6">
      <PageHeader
        title="Projects"
        description={activeWorkspace ? `Projects in ${activeWorkspace.name}` : "Your projects"}
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!workspaceId}>
            <Plus className="size-4" />
            New project
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects…"
            className="pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!workspaceId ? (
        <EmptyState
          icon={FolderKanban}
          title="No workspace selected"
          description="Create or select a workspace to see its projects."
        />
      ) : projectsQuery.isLoading ? (
        <LoadingState rows={4} />
      ) : projectsQuery.isError ? (
        <ErrorState message={getErrorMessage(projectsQuery.error)} onRetry={() => void projectsQuery.refetch()} />
      ) : (projectsQuery.data ?? []).length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to start organizing work."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Create project
            </Button>
          }
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects match your filters"
          description="Try a different search term or status filter."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card
              key={project.id}
              className="cursor-pointer transition-colors hover:bg-accent/40"
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="line-clamp-1 text-sm">{project.name}</CardTitle>
                  <div onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7" aria-label="Project actions">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => navigate(`/projects/${project.id}`)}>
                          Overview
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setEditing(project)}>Edit</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {project.status === "archived" ? (
                          <DropdownMenuItem
                            onSelect={() => archiveProject.mutate({ id: project.id, status: "active" })}
                          >
                            Restore project
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onSelect={() => archiveProject.mutate({ id: project.id, status: "archived" })}
                          >
                            Archive project
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => setToDelete(project)}
                        >
                          Delete project
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <CardDescription className="flex items-center gap-2">
                  <Badge variant="outline">{project.key}</Badge>
                  <ProjectStatusBadge status={project.status} />
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                  {project.description || "No description yet."}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {project.startDate || project.endDate
                    ? `${formatDate(project.startDate)} → ${formatDate(project.endDate)}`
                    : `Created ${formatDate(project.createdAt)}`}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ProjectFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        workspaceId={workspaceId}
      />
      <ProjectFormDialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        mode="edit"
        project={editing ?? undefined}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete project"
        description={`Delete "${toDelete?.name ?? ""}" permanently? Its boards, issues and sprints will also be removed. This cannot be undone.`}
        confirmLabel="Delete project"
        loading={deleteProject.isPending}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteProject.mutateAsync(toDelete.id);
          setToDelete(null);
        }}
      />
    </div>
  );
}
