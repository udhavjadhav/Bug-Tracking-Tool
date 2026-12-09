import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { Sprint } from "@frugal/shared-types";
import { createSprintSchema, updateSprintSchema } from "@frugal/shared-validation";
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
import { Textarea } from "@/components/ui/textarea";
import { FormField, Spinner } from "@/components/shared";
import { useCreateSprint, useUpdateSprint } from "@/features/sprints/hooks";
import { getErrorMessage } from "@/lib/apiClient";

interface SprintFormValues {
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
}

const EMPTY_VALUES: SprintFormValues = { name: "", goal: "", startDate: "", endDate: "" };

function toDateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export function sprintDurationDays(sprint: Pick<Sprint, "startDate" | "endDate">): number | null {
  if (!sprint.startDate || !sprint.endDate) return null;
  const start = new Date(sprint.startDate).getTime();
  const end = new Date(sprint.endDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function SprintFormDialog({
  open,
  onOpenChange,
  mode,
  projectId,
  sprint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  projectId: string;
  sprint?: Sprint;
}) {
  const createSprint = useCreateSprint();
  const updateSprint = useUpdateSprint(sprint?.id ?? "");
  const form = useForm<SprintFormValues>({ defaultValues: EMPTY_VALUES });
  const errors = form.formState.errors;
  const isPending = createSprint.isPending || updateSprint.isPending;
  const mutationError = mode === "create" ? createSprint.error : updateSprint.error;

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && sprint) {
      form.reset({
        name: sprint.name,
        goal: sprint.goal ?? "",
        startDate: toDateInput(sprint.startDate),
        endDate: toDateInput(sprint.endDate),
      });
    } else {
      form.reset(EMPTY_VALUES);
    }
  }, [open, mode, sprint, form]);

  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const duration =
    startDate && endDate
      ? sprintDurationDays({ startDate, endDate })
      : null;

  function handleSubmit(values: SprintFormValues) {
    if (mode === "create") {
      const parsed = createSprintSchema.safeParse({
        projectId,
        name: values.name,
        goal: values.goal || undefined,
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
      });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          form.setError(issue.path.join(".") as keyof SprintFormValues, { message: issue.message });
        }
        return;
      }
      createSprint.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
      return;
    }
    if (!sprint) return;
    const parsed = updateSprintSchema.safeParse({
      name: values.name,
      goal: values.goal || undefined,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        form.setError(issue.path.join(".") as keyof SprintFormValues, { message: issue.message });
      }
      return;
    }
    updateSprint.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Create sprint" : "Edit sprint"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Plan a sprint, then drag issues into it from the backlog."
              : "Update sprint name, goal and schedule."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          <FormField label="Sprint name" htmlFor="sprint-name" error={errors.name?.message}>
            <Input id="sprint-name" placeholder="Sprint 1" autoFocus {...form.register("name")} />
          </FormField>
          <FormField label="Sprint goal (optional)" htmlFor="sprint-goal" error={errors.goal?.message}>
            <Textarea id="sprint-goal" rows={2} placeholder="What should this sprint achieve?" {...form.register("goal")} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start date" htmlFor="sprint-start" error={errors.startDate?.message}>
              <Input id="sprint-start" type="date" {...form.register("startDate")} />
            </FormField>
            <FormField label="End date" htmlFor="sprint-end" error={errors.endDate?.message}>
              <Input id="sprint-end" type="date" {...form.register("endDate")} />
            </FormField>
          </div>
          {duration !== null ? (
            <p className="text-xs text-muted-foreground">
              Duration: {duration} day{duration === 1 ? "" : "s"}
            </p>
          ) : null}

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
              {mode === "create" ? "Create sprint" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
