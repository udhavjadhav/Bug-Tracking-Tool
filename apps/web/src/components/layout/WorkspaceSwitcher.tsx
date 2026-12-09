import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import type { Workspace } from "@frugal/shared-types";
import { createWorkspaceSchema, type CreateWorkspaceInput } from "@frugal/shared-validation";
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
import { FormField, Spinner } from "@/components/shared";
import { getData, getErrorMessage, postData } from "@/lib/apiClient";
import { cn, getInitials } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

export function useWorkspaces() {
  return useQuery({
    queryKey: ["workspaces"],
    queryFn: () => getData<Workspace[]>("/workspaces"),
  });
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const setWorkspaceId = useUiStore((s) => s.setWorkspaceId);
  const form = useForm<CreateWorkspaceInput>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "", description: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: CreateWorkspaceInput) => postData<Workspace>("/workspaces", values),
    onSuccess: (workspace) => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      setWorkspaceId(workspace.id);
      form.reset();
      onOpenChange(false);
    },
  });

  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create workspace</DialogTitle>
          <DialogDescription>
            A workspace groups your projects, boards and team members.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          noValidate
        >
          <FormField label="Name" htmlFor="ws-name" error={errors.name?.message}>
            <Input id="ws-name" placeholder="Acme Inc." autoFocus {...form.register("name")} />
          </FormField>
          <FormField
            label="Description (optional)"
            htmlFor="ws-desc"
            error={errors.description?.message}
          >
            <Input
              id="ws-desc"
              placeholder="What is this workspace for?"
              {...form.register("description")}
            />
          </FormField>
          {mutation.isError ? (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {getErrorMessage(mutation.error)}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              Create workspace
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const { data: workspaces = [], isLoading, isError } = useWorkspaces();
  const workspaceId = useUiStore((s) => s.workspaceId);
  const setWorkspaceId = useUiStore((s) => s.setWorkspaceId);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const [createOpen, setCreateOpen] = React.useState(false);

  React.useEffect(() => {
    if (workspaces.length === 0) return;
    // Correct a stale persisted workspaceId (e.g. after a DB reseed or account switch).
    if (!workspaceId || !workspaces.some((w) => w.id === workspaceId)) {
      setWorkspaceId(workspaces[0].id);
    }
  }, [workspaceId, workspaces, setWorkspaceId]);

  const active = workspaces.find((w) => w.id === workspaceId) ?? workspaces[0];

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={toggleSidebar}
        title={active?.name ?? "Workspace"}
        className="mx-auto flex size-9 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
      >
        {active ? getInitials(active.name) : "W"}
      </button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-10 w-full justify-between px-2 font-normal">
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded bg-primary text-[11px] font-semibold text-primary-foreground">
                {active ? getInitials(active.name) : "W"}
              </span>
              <span className="truncate text-sm font-medium">
                {isLoading
                  ? "Loading…"
                  : isError
                    ? "Workspace unavailable"
                    : (active?.name ?? "No workspace")}
              </span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {workspaces.map((workspace) => (
            <DropdownMenuItem
              key={workspace.id}
              onSelect={() => setWorkspaceId(workspace.id)}
              className={cn(workspace.id === active?.id && "bg-accent")}
            >
              <span className="flex size-5 items-center justify-center rounded bg-muted text-[10px] font-semibold">
                {getInitials(workspace.name)}
              </span>
              <span className="flex-1 truncate">{workspace.name}</span>
              {workspace.id === active?.id ? <Check className="size-4" /> : null}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Create workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
