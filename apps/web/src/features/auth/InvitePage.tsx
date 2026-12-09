import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import type { Invitation, WorkspaceMember } from "@frugal/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/shared";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { getData, getErrorMessage, postData } from "@/lib/apiClient";
import { formatDate, getInitials } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";

interface InvitationLookup {
  invitation: Invitation;
  workspaceName: string;
}

export function InvitePage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const setWorkspaceId = useUiStore((s) => s.setWorkspaceId);
  const [rejected, setRejected] = useState(false);

  const lookup = useQuery({
    queryKey: ["invitation", token],
    queryFn: () => getData<InvitationLookup>(`/invitations/${token}`),
    enabled: Boolean(token),
  });

  const accept = useMutation({
    mutationFn: () => postData<WorkspaceMember>("/invitations/accept", { token }),
    onSuccess: (_data, _vars, _ctx) => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      const invitation = lookup.data?.invitation;
      if (invitation) setWorkspaceId(invitation.workspaceId);
      navigate("/", { replace: true });
    },
  });

  const reject = useMutation({
    mutationFn: () => postData<{ rejected: true }>("/invitations/reject", { token }),
    onSuccess: () => setRejected(true),
  });

  const invitation = lookup.data?.invitation;
  const workspaceName = lookup.data?.workspaceName ?? "a workspace";

  return (
    <AuthLayout title="Workspace invitation" description="You’ve been invited to collaborate.">
      <div className="space-y-4">
        {lookup.isLoading ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <Spinner className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading invitation…</p>
          </div>
        ) : lookup.isError ? (
          <div className="space-y-3 text-center">
            <AlertCircle className="mx-auto size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">{getErrorMessage(lookup.error)}</p>
            <Button variant="outline" className="w-full" onClick={() => navigate(accessToken ? "/" : "/login")}>
              {accessToken ? "Go to dashboard" : "Go to log in"}
            </Button>
          </div>
        ) : rejected ? (
          <div className="space-y-3 text-center">
            <XCircle className="mx-auto size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Invitation rejected. You can close this page.</p>
          </div>
        ) : invitation?.status === "accepted" ? (
          <div className="space-y-3 text-center">
            <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
            <p className="text-sm text-muted-foreground">
              This invitation has already been accepted.
            </p>
            <Button className="w-full" onClick={() => navigate("/")}>
              Go to dashboard
            </Button>
          </div>
        ) : invitation?.status === "rejected" ? (
          <div className="space-y-3 text-center">
            <XCircle className="mx-auto size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">This invitation was rejected.</p>
          </div>
        ) : invitation?.status === "expired" ? (
          <div className="space-y-3 text-center">
            <AlertCircle className="mx-auto size-8 text-destructive" />
            <p className="text-sm text-muted-foreground">
              This invitation has expired. Ask a workspace admin to send a new one.
            </p>
          </div>
        ) : invitation ? (
          <>
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="flex size-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
                {getInitials(workspaceName)}
              </span>
              <p className="text-sm">
                Join <span className="font-semibold">{workspaceName}</span> as{" "}
                <Badge variant="secondary" className="capitalize">
                  {invitation.role}
                </Badge>
              </p>
              <p className="text-xs text-muted-foreground">
                Invited for {invitation.email} · expires {formatDate(invitation.expiresAt)}
              </p>
            </div>

            {accept.isError ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {getErrorMessage(accept.error)}
              </p>
            ) : null}
            {reject.isError ? (
              <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {getErrorMessage(reject.error)}
              </p>
            ) : null}

            {accessToken ? (
              <Button
                className="w-full"
                disabled={accept.isPending || reject.isPending}
                onClick={() => accept.mutate()}
              >
                {accept.isPending ? <Spinner /> : null}
                Accept invitation
              </Button>
            ) : (
              <Button
                className="w-full"
                onClick={() => navigate("/login", { state: { from: `/invite/${token}` } })}
              >
                Log in to accept
              </Button>
            )}
            <Button
              variant="ghost"
              className="w-full"
              disabled={accept.isPending || reject.isPending}
              onClick={() => reject.mutate()}
            >
              {reject.isPending ? <Spinner /> : null}
              Reject invitation
            </Button>
          </>
        ) : null}
      </div>
    </AuthLayout>
  );
}
