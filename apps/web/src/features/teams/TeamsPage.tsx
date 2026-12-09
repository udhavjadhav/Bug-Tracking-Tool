import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, MailPlus, Trash2, UserPlus, Users } from "lucide-react";
import type { Invitation, MemberRole, WorkspaceMember } from "@frugal/shared-types";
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
  Spinner,
  StatusBadge,
  UserAvatar,
} from "@/components/shared";
import { useWorkspaces } from "@/components/layout/WorkspaceSwitcher";
import { useWorkspaceMembers } from "@/features/projects/hooks";
import { useIssues, useMemberProfile } from "@/features/issues/hooks";
import { IssueDetailDrawer } from "@/features/issues/IssueDetailDrawer";
import { deleteData, getData, getErrorMessage, patchData, postData } from "@/lib/apiClient";
import { formatDate } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

const ROLE_OPTIONS: MemberRole[] = ["admin", "member", "guest", "viewer"];

function RoleBadge({ role }: { role: MemberRole }) {
  const variant = role === "owner" ? "default" : role === "admin" ? "secondary" : "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {role}
    </Badge>
  );
}

function InvitationStatusBadge({ status }: { status: Invitation["status"] }) {
  const variant =
    status === "pending" ? "secondary" : status === "accepted" ? "default" : "outline";
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

type InviteResponse = Invitation & { devToken?: string };

function MemberProfileDialog({
  workspaceId,
  userId,
  onClose,
  onOpenIssue,
}: {
  workspaceId: string | null;
  userId: string | null;
  onClose: () => void;
  onOpenIssue: (issueId: string) => void;
}) {
  const profileQuery = useMemberProfile(workspaceId, userId);
  const profile = profileQuery.data;
  const member = profile?.member;

  return (
    <Dialog
      open={Boolean(userId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Member profile</DialogTitle>
          <DialogDescription>Assigned work and project roles.</DialogDescription>
        </DialogHeader>
        {profileQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : profileQuery.isError ? (
          <p className="text-sm text-destructive">{getErrorMessage(profileQuery.error)}</p>
        ) : profile && member ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <UserAvatar user={member.user ?? null} name={member.user?.name} className="size-10" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {member.user?.name ?? "Unknown user"}
                </p>
                <p className="truncate text-xs text-muted-foreground">{member.user?.email ?? ""}</p>
              </div>
              <span className="flex-1" />
              <RoleBadge role={member.role} />
            </div>
            <p className="text-xs text-muted-foreground">Joined {formatDate(member.createdAt)}</p>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Assigned tasks ({profile.assignedIssues.length})
              </h4>
              <div className="space-y-1">
                {profile.assignedIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenIssue(issue.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <span className="text-xs font-medium text-muted-foreground">
                      {issue.issueKey}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                    <StatusBadge status={issue.status} />
                  </button>
                ))}
                {profile.assignedIssues.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No open assigned issues.</p>
                ) : null}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Project assignments
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {profile.projectAssignments.map((assignment) => (
                  <span
                    key={assignment.project.id}
                    className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
                  >
                    {assignment.project.name} ({assignment.project.key})
                    <Badge variant="secondary" className="capitalize">
                      {assignment.role}
                    </Badge>
                  </span>
                ))}
                {profile.projectAssignments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Not assigned to any project yet.</p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function TeamsPage() {
  const queryClient = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const workspaceId = useUiStore((s) => s.workspaceId);
  const { data: workspaces = [] } = useWorkspaces();
  const activeWorkspace = workspaces.find((w) => w.id === workspaceId);
  const membersQuery = useWorkspaceMembers(workspaceId);
  const invitationsQuery = useQuery({
    queryKey: ["invitations", workspaceId],
    queryFn: () => getData<Invitation[]>(`/workspaces/${workspaceId}/invitations`),
    enabled: Boolean(workspaceId),
  });

  const [addOpen, setAddOpen] = useState(false);
  const [mode, setMode] = useState<"existing" | "invite">("existing");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MemberRole>("member");
  const [formError, setFormError] = useState<string | null>(null);
  const [devInviteToken, setDevInviteToken] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(null);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Invitation | null>(null);

  const invalidateMembers = () =>
    void queryClient.invalidateQueries({ queryKey: ["workspace-members", workspaceId] });
  const invalidateInvitations = () =>
    void queryClient.invalidateQueries({ queryKey: ["invitations", workspaceId] });

  const updateRole = useMutation({
    mutationFn: ({ memberId, nextRole }: { memberId: string; nextRole: MemberRole }) =>
      patchData<WorkspaceMember>(`/workspaces/${workspaceId}/members/${memberId}`, {
        role: nextRole,
      }),
    onSuccess: invalidateMembers,
  });

  const removeMember = useMutation({
    mutationFn: (memberId: string) =>
      deleteData<{ id: string }>(`/workspaces/${workspaceId}/members/${memberId}`),
    onSuccess: invalidateMembers,
  });

  const addMember = useMutation({
    mutationFn: () =>
      postData<WorkspaceMember>(`/workspaces/${workspaceId}/members`, { email, role }),
    onSuccess: () => {
      invalidateMembers();
      setAddOpen(false);
      setEmail("");
      setFormError(null);
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const createInvitation = useMutation({
    mutationFn: () =>
      postData<InviteResponse>(`/workspaces/${workspaceId}/invitations`, { email, role }),
    onSuccess: (data) => {
      invalidateInvitations();
      if (data.devToken) {
        setDevInviteToken(data.devToken);
      } else {
        setAddOpen(false);
        setEmail("");
      }
      setFormError(null);
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const cancelInvitation = useMutation({
    mutationFn: (invitationId: string) =>
      deleteData<{ id: string }>(`/workspaces/${workspaceId}/invitations/${invitationId}`),
    onSuccess: invalidateInvitations,
  });

  const isSubmitting = addMember.isPending || createInvitation.isPending;

  function submitAdd() {
    setFormError(null);
    setDevInviteToken(null);
    if (!email.includes("@")) {
      setFormError("Enter a valid email address.");
      return;
    }
    if (mode === "existing") addMember.mutate();
    else createInvitation.mutate();
  }

  const members = membersQuery.data ?? [];
  const invitations = invitationsQuery.data ?? [];
  const workloadQuery = useIssues({ limit: 100 });
  const workloadByUser = new Map<string, { open: number; points: number }>();
  for (const issue of workloadQuery.data?.items ?? []) {
    if (!issue.assigneeId || issue.status === "done") continue;
    const entry = workloadByUser.get(issue.assigneeId) ?? { open: 0, points: 0 };
    entry.open += 1;
    entry.points += issue.storyPoints ?? 0;
    workloadByUser.set(issue.assigneeId, entry);
  }
  const maxWorkload = Math.max(1, ...[...workloadByUser.values()].map((w) => w.open));

  return (
    <div className="p-4 md:p-6">
      <PageHeader
        title="Members"
        description={activeWorkspace ? `People in ${activeWorkspace.name}` : "Workspace members"}
        actions={
          <Button
            size="sm"
            onClick={() => {
              setAddOpen(true);
              setDevInviteToken(null);
            }}
            disabled={!workspaceId}
          >
            <UserPlus className="size-4" />
            Add member
          </Button>
        }
      />

      {!workspaceId ? (
        <EmptyState
          icon={Users}
          title="No workspace selected"
          description="Select a workspace to manage its members."
        />
      ) : membersQuery.isLoading ? (
        <LoadingState rows={4} />
      ) : membersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(membersQuery.error)}
          onRetry={() => void membersQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Workspace members</CardTitle>
              <CardDescription>
                {members.length} member{members.length === 1 ? "" : "s"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead className="w-44">Role</TableHead>
                    <TableHead className="w-36">Joined</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => {
                    const isSelf = member.userId === me?.id;
                    const locked = member.role === "owner" || isSelf;
                    return (
                      <TableRow key={member.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setProfileUserId(member.userId)}
                            className="flex items-center gap-2 text-left"
                          >
                            <UserAvatar user={member.user ?? null} name={member.user?.name} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium hover:underline">
                                {member.user?.name ?? "Unknown user"}
                                {isSelf ? (
                                  <span className="text-muted-foreground"> (you)</span>
                                ) : null}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {member.user?.email ?? ""}
                              </p>
                            </div>
                          </button>
                        </TableCell>
                        <TableCell>
                          {locked ? (
                            <RoleBadge role={member.role} />
                          ) : (
                            <Select
                              value={member.role}
                              onValueChange={(value) =>
                                updateRole.mutate({
                                  memberId: member.id,
                                  nextRole: value as MemberRole,
                                })
                              }
                              disabled={updateRole.isPending}
                            >
                              <SelectTrigger className="h-8 w-32 capitalize">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ROLE_OPTIONS.map((option) => (
                                  <SelectItem key={option} value={option} className="capitalize">
                                    {option}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(member.createdAt)}
                        </TableCell>
                        <TableCell>
                          {!locked ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive hover:text-destructive"
                              aria-label="Remove member"
                              onClick={() => setRemoveTarget(member)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Workload overview</CardTitle>
              <CardDescription>Open assigned issues per member (first 100 issues).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {members.map((member) => {
                const workload = workloadByUser.get(member.userId) ?? { open: 0, points: 0 };
                return (
                  <div key={member.id} className="flex items-center gap-3">
                    <UserAvatar
                      user={member.user ?? null}
                      name={member.user?.name}
                      className="size-6"
                    />
                    <span className="w-40 truncate text-sm">
                      {member.user?.name ?? "Unknown user"}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full bg-primary"
                        style={{ width: `${Math.round((workload.open / maxWorkload) * 100)}%` }}
                      />
                    </span>
                    <span className="w-36 text-right text-xs text-muted-foreground">
                      {workload.open} open · {workload.points} pts
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Invitations</CardTitle>
              <CardDescription>People invited to this workspace by email.</CardDescription>
            </CardHeader>
            <CardContent>
              {invitationsQuery.isLoading ? (
                <LoadingState rows={2} />
              ) : invitationsQuery.isError ? (
                <p className="text-sm text-muted-foreground">
                  Only workspace owners and admins can view invitations.
                </p>
              ) : invitations.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">No invitations yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead className="w-32">Role</TableHead>
                      <TableHead className="w-32">Status</TableHead>
                      <TableHead className="w-36">Expires</TableHead>
                      <TableHead className="w-16" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitations.map((invitation) => (
                      <TableRow key={invitation.id}>
                        <TableCell>{invitation.email}</TableCell>
                        <TableCell>
                          <RoleBadge role={invitation.role} />
                        </TableCell>
                        <TableCell>
                          <InvitationStatusBadge status={invitation.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(invitation.expiresAt)}
                        </TableCell>
                        <TableCell>
                          {invitation.status === "pending" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive hover:text-destructive"
                              aria-label="Cancel invitation"
                              onClick={() => setCancelTarget(invitation)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{mode === "existing" ? "Add member" : "Invite by email"}</DialogTitle>
            <DialogDescription>
              {mode === "existing"
                ? "Add someone who already has a Frugal account."
                : "Send an invitation link to a new teammate."}
            </DialogDescription>
          </DialogHeader>

          {devInviteToken ? (
            <div className="space-y-4 text-center">
              <Link2 className="mx-auto size-8 text-emerald-600" />
              <p className="text-sm text-muted-foreground">
                Invitation created. In development mode you can open the invite link directly:
              </p>
              <Button asChild className="w-full">
                <a href={`/invite/${devInviteToken}`}>Open invite link (dev)</a>
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setAddOpen(false);
                  setDevInviteToken(null);
                  setEmail("");
                }}
              >
                Done
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={mode === "existing" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setMode("existing");
                    setFormError(null);
                  }}
                >
                  <UserPlus className="size-4" />
                  Existing user
                </Button>
                <Button
                  type="button"
                  variant={mode === "invite" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setMode("invite");
                    setFormError(null);
                  }}
                >
                  <MailPlus className="size-4" />
                  Invite by email
                </Button>
              </div>

              <FormField label="Email address">
                <Input
                  type="email"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </FormField>
              <FormField label="Role">
                <Select value={role} onValueChange={(v) => setRole(v as MemberRole)}>
                  <SelectTrigger className="capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option} className="capitalize">
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {formError ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {formError}
                </p>
              ) : null}

              <DialogFooter>
                <Button variant="outline" onClick={() => setAddOpen(false)}>
                  Cancel
                </Button>
                <Button disabled={isSubmitting} onClick={submitAdd}>
                  {isSubmitting ? <Spinner /> : null}
                  {mode === "existing" ? "Add member" : "Send invitation"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MemberProfileDialog
        workspaceId={workspaceId}
        userId={profileUserId}
        onClose={() => setProfileUserId(null)}
        onOpenIssue={setSelectedIssueId}
      />
      <IssueDetailDrawer
        issueId={selectedIssueId}
        onClose={() => setSelectedIssueId(null)}
        onOpenIssue={setSelectedIssueId}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove member"
        description={`Remove ${removeTarget?.user?.name ?? "this member"} from the workspace? They will lose access to all projects.`}
        confirmLabel="Remove member"
        loading={removeMember.isPending}
        onConfirm={async () => {
          if (!removeTarget) return;
          await removeMember.mutateAsync(removeTarget.id);
          setRemoveTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancel invitation"
        description={`Cancel the invitation for ${cancelTarget?.email ?? ""}? The invite link will stop working.`}
        confirmLabel="Cancel invitation"
        loading={cancelInvitation.isPending}
        onConfirm={async () => {
          if (!cancelTarget) return;
          await cancelInvitation.mutateAsync(cancelTarget.id);
          setCancelTarget(null);
        }}
      />
    </div>
  );
}
