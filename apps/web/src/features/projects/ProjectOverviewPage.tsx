import { useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ProjectMemberRole, ProjectStatus } from "@frugal/shared-types";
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
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  Spinner,
  UserAvatar,
} from "@/components/shared";
import { useWorkspaces } from "@/components/layout/WorkspaceSwitcher";
import { ProjectTabs } from "@/components/layout/ProjectTabs";
import { ProjectFormDialog } from "@/features/projects/ProjectFormDialog";
import { ProjectStatusBadge } from "@/features/projects/ProjectsPage";
import {
  useAddProjectMember,
  useDeleteProject,
  useProject,
  useProjectMembers,
  useRemoveProjectMember,
  useUpdateProject,
  useUpdateProjectMember,
  useWorkspaceMembers,
} from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{children}</span>
    </div>
  );
}

export function ProjectOverviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user);
  const projectQuery = useProject(id);
  const project = projectQuery.data;
  const membersQuery = useProjectMembers(id);
  const workspaceMembersQuery = useWorkspaceMembers(project?.workspaceId);
  const { data: workspaces = [] } = useWorkspaces();
  const updateProject = useUpdateProject(id);
  const deleteProject = useDeleteProject();
  const updateMember = useUpdateProjectMember(id);
  const removeMember = useRemoveProjectMember(id);
  const addMember = useAddProjectMember(id);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<ProjectMemberRole>("member");

  if (projectQuery.isLoading) {
    return (
      <div className="p-4 md:p-6">
        <LoadingState rows={5} />
      </div>
    );
  }

  if (projectQuery.isError || !project) {
    return (
      <div className="p-4 md:p-6">
        <ErrorState
          message={projectQuery.error ? getErrorMessage(projectQuery.error) : "Project not found."}
          onRetry={() => void projectQuery.refetch()}
        />
      </div>
    );
  }

  const workspaceMembers = workspaceMembersQuery.data ?? [];
  const projectMembers = membersQuery.data ?? [];
  const myWorkspaceMember = workspaceMembers.find((m) => m.userId === me?.id);
  const myProjectMember = projectMembers.find((m) => m.userId === me?.id);
  const canManage =
    project.ownerId === me?.id ||
    myProjectMember?.role === "lead" ||
    myWorkspaceMember?.role === "owner" ||
    myWorkspaceMember?.role === "admin";

  function nameOf(userId?: string | null): string {
    if (!userId) return "—";
    return workspaceMembers.find((m) => m.userId === userId)?.user?.name ?? "Unknown user";
  }

  const candidates = workspaceMembers.filter(
    (m) => !projectMembers.some((pm) => pm.userId === m.userId),
  );
  const removeTargetMember = projectMembers.find((m) => m.id === removeTarget);

  return (
    <div className="p-4 md:p-6">
      <ProjectTabs projectId={id} active="summary" />
      <Button variant="ghost" size="sm" className="-ml-2 mb-2" asChild>
        <Link to="/projects">
          <ArrowLeft className="size-4" />
          All projects
        </Link>
      </Button>

      <PageHeader
        title={project.name}
        description={`${project.key} · ${workspaces.find((w) => w.id === project.workspaceId)?.name ?? "Workspace"}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              Edit project
            </Button>
            {project.status === "archived" ? (
              <Button
                variant="outline"
                size="sm"
                disabled={updateProject.isPending}
                onClick={() => updateProject.mutate({ status: "active" })}
              >
                Restore
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                disabled={updateProject.isPending}
                onClick={() => updateProject.mutate({ status: "archived" })}
              >
                Archive
              </Button>
            )}
            <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">About</CardTitle>
            <CardDescription>{project.description || "No description yet."}</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            <DetailRow label="Status">
              <span className="flex items-center gap-2">
                <ProjectStatusBadge status={project.status} />
                <Select
                  value={project.status}
                  onValueChange={(value) =>
                    updateProject.mutate({ status: value as ProjectStatus })
                  }
                  disabled={updateProject.isPending}
                >
                  <SelectTrigger className="h-8 w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </span>
            </DetailRow>
            <DetailRow label="Project key">
              <Badge variant="outline">{project.key}</Badge>
            </DetailRow>
            <DetailRow label="Owner">{nameOf(project.ownerId)}</DetailRow>
            <DetailRow label="Lead">{nameOf(project.leadId)}</DetailRow>
            <DetailRow label="Start date">{formatDate(project.startDate)}</DetailRow>
            <DetailRow label="End date">{formatDate(project.endDate)}</DetailRow>
            <DetailRow label="Created">{formatDate(project.createdAt)}</DetailRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-sm">Project members</CardTitle>
              <CardDescription>
                {projectMembers.length} member{projectMembers.length === 1 ? "" : "s"}
              </CardDescription>
            </div>
            {canManage ? (
              <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-1">
            {membersQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : membersQuery.isError ? (
              <p className="text-sm text-destructive">{getErrorMessage(membersQuery.error)}</p>
            ) : projectMembers.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No project members yet.
              </p>
            ) : (
              projectMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-accent/50"
                >
                  <UserAvatar user={member.user ?? null} name={member.user?.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {member.user?.name ?? "Unknown user"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.user?.email ?? ""}
                    </p>
                  </div>
                  {canManage && member.userId !== project.ownerId ? (
                    <>
                      <Select
                        value={member.role}
                        onValueChange={(value) =>
                          updateMember.mutate({
                            memberId: member.id,
                            values: { role: value as ProjectMemberRole },
                          })
                        }
                        disabled={updateMember.isPending}
                      >
                        <SelectTrigger className="h-8 w-28 capitalize">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="lead">Lead</SelectItem>
                          <SelectItem value="member">Member</SelectItem>
                          <SelectItem value="viewer">Viewer</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        aria-label="Remove member"
                        onClick={() => setRemoveTarget(member.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </>
                  ) : (
                    <Badge variant="secondary" className="capitalize">
                      {member.role}
                    </Badge>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ProjectFormDialog open={editOpen} onOpenChange={setEditOpen} mode="edit" project={project} />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete project"
        description={`Delete "${project.name}" permanently? Its boards, issues and sprints will also be removed. This cannot be undone.`}
        confirmLabel="Delete project"
        loading={deleteProject.isPending}
        onConfirm={async () => {
          await deleteProject.mutateAsync(project.id);
          setDeleteOpen(false);
          navigate("/projects");
        }}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove project member"
        description={`Remove ${removeTargetMember?.user?.name ?? "this member"} from this project?`}
        confirmLabel="Remove"
        loading={removeMember.isPending}
        onConfirm={async () => {
          if (!removeTarget) return;
          await removeMember.mutateAsync(removeTarget);
          setRemoveTarget(null);
        }}
      />

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add project member</DialogTitle>
            <DialogDescription>Choose a workspace member to add to this project.</DialogDescription>
          </DialogHeader>
          {candidates.length === 0 ? (
            <EmptyState
              icon={Plus}
              title="No candidates"
              description="Everyone in the workspace is already on this project."
            />
          ) : (
            <div className="space-y-4">
              <FormField label="Workspace member">
                <Select value={newUserId} onValueChange={setNewUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((member) => (
                      <SelectItem key={member.id} value={member.userId}>
                        {member.user?.name ?? member.userId}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Project role">
                <Select value={newRole} onValueChange={(v) => setNewRole(v as ProjectMemberRole)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              {addMember.isError ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {getErrorMessage(addMember.error)}
                </p>
              ) : null}
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={!newUserId || addMember.isPending}
                  onClick={() =>
                    addMember.mutate(
                      { userId: newUserId, role: newRole },
                      {
                        onSuccess: () => {
                          setAddOpen(false);
                          setNewUserId("");
                          setNewRole("member");
                        },
                      },
                    )
                  }
                >
                  {addMember.isPending ? <Spinner /> : null}
                  Add member
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
