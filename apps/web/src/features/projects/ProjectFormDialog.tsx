import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import type { Project, ProjectStatus } from "@frugal/shared-types";
import {
  createProjectSchema,
  updateProjectSchema,
} from "@frugal/shared-validation";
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
import { Textarea } from "@/components/ui/textarea";
import { FormField, Spinner } from "@/components/shared";
import { useCreateProject, useUpdateProject, useWorkspaceMembers } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";

interface ProjectFormValues {
  name: string;
  key: string;
  description: string;
  leadId: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
}

const EMPTY_VALUES: ProjectFormValues = {
  name: "",
  key: "",
  description: "",
  leadId: "none",
  status: "active",
  startDate: "",
  endDate: "",
};

function toDateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  mode,
  project,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  project?: Project;
  workspaceId?: string | null;
}) {
  const resolvedWorkspaceId = project?.workspaceId ?? workspaceId ?? null;
  const membersQuery = useWorkspaceMembers(resolvedWorkspaceId);
  const createProject = useCreateProject();
  const updateProject = useUpdateProject(project?.id ?? "");
  const form = useForm<ProjectFormValues>({ defaultValues: EMPTY_VALUES });
  const errors = form.formState.errors;
  const isPending = createProject.isPending || updateProject.isPending;
  const mutationError = mode === "create" ? createProject.error : updateProject.error;

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && project) {
      form.reset({
        name: project.name,
        key: project.key,
        description: project.description ?? "",
        leadId: project.leadId ?? "none",
        status: project.status,
        startDate: toDateInput(project.startDate),
        endDate: toDateInput(project.endDate),
      });
    } else {
      form.reset(EMPTY_VALUES);
    }
  }, [open, mode, project, form]);

  function handleSubmit(values: ProjectFormValues) {
    if (mode === "create") {
      if (!resolvedWorkspaceId) return;
      const parsed = createProjectSchema.safeParse({
        workspaceId: resolvedWorkspaceId,
        name: values.name,
        key: values.key,
        description: values.description || undefined,
        leadId: values.leadId !== "none" ? values.leadId : undefined,
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
      });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          form.setError(issue.path.join(".") as keyof ProjectFormValues, { message: issue.message });
        }
        return;
      }
      createProject.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
      return;
    }

    if (!project) return;
    const parsed = updateProjectSchema.safeParse({
      name: values.name,
      description: values.description || undefined,
      status: values.status,
      leadId: values.leadId !== "none" ? values.leadId : undefined,
      startDate: values.startDate || null,
      endDate: values.endDate || null,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        form.setError(issue.path.join(".") as keyof ProjectFormValues, { message: issue.message });
      }
      return;
    }
    updateProject.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Create project" : "Edit project"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Projects organize issues, boards and sprints for your team."
              : "Update project details, lead and schedule."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <FormField label="Name" htmlFor="project-name" error={errors.name?.message}>
                <Input id="project-name" placeholder="Website redesign" autoFocus {...form.register("name")} />
              </FormField>
            </div>
            <FormField
              label="Key"
              htmlFor="project-key"
              error={errors.key?.message}
              hint={mode === "edit" ? "Fixed after creation" : undefined}
            >
              <Input
                id="project-key"
                placeholder="WEB"
                disabled={mode === "edit"}
                className="uppercase"
                {...form.register("key")}
              />
            </FormField>
          </div>

          <FormField label="Description (optional)" htmlFor="project-desc" error={errors.description?.message}>
            <Textarea id="project-desc" placeholder="What is this project about?" rows={3} {...form.register("description")} />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Project lead" htmlFor="project-lead" error={errors.leadId?.message}>
              <Controller
                control={form.control}
                name="leadId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="project-lead">
                      <SelectValue placeholder="No lead" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No lead</SelectItem>
                      {(membersQuery.data ?? []).map((member) => (
                        <SelectItem key={member.id} value={member.userId}>
                          {member.user?.name ?? member.userId}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>

            {mode === "edit" ? (
              <FormField label="Status" htmlFor="project-status" error={errors.status?.message}>
                <Controller
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="project-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            ) : (
              <div />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start date (optional)" htmlFor="project-start" error={errors.startDate?.message}>
              <Input id="project-start" type="date" {...form.register("startDate")} />
            </FormField>
            <FormField label="End date (optional)" htmlFor="project-end" error={errors.endDate?.message}>
              <Input id="project-end" type="date" {...form.register("endDate")} />
            </FormField>
          </div>

          {mutationError ? (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {getErrorMessage(mutationError)}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Spinner /> : null}
              {mode === "create" ? "Create project" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
