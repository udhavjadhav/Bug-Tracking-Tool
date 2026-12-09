import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus, IssueType } from "@frugal/shared-types";
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
} from "@frugal/shared-types";
import { createIssueSchema, updateIssueSchema } from "@frugal/shared-validation";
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
import {
  useBoards,
  useCreateIssue,
  useCreateLabel,
  useIssues,
  useLabels,
  useSprints,
  useUpdateIssue,
} from "@/features/issues/hooks";
import { useProjects, useWorkspaceMembers } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

export interface IssueFormPreset {
  boardId?: string;
  status?: IssueStatus;
  parentId?: string;
  type?: IssueType;
  sprintId?: string;
}

interface IssueFormValues {
  title: string;
  description: string;
  type: IssueType;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeId: string;
  sprintId: string;
  boardId: string;
  parentId: string;
  storyPoints: string;
  startDate: string;
  dueDate: string;
}

const EMPTY_VALUES: IssueFormValues = {
  title: "",
  description: "",
  type: "task",
  status: "todo",
  priority: "medium",
  assigneeId: "none",
  sprintId: "none",
  boardId: "none",
  parentId: "none",
  storyPoints: "",
  startDate: "",
  dueDate: "",
};

function toDateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : "";
}

export function IssueFormDialog({
  open,
  onOpenChange,
  mode,
  projectId,
  preset,
  issue,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  projectId?: string;
  preset?: IssueFormPreset;
  issue?: Issue;
  onCreated?: (issue: Issue) => void;
}) {
  const workspaceId = useUiStore((s) => s.workspaceId);
  const projectsQuery = useProjects(workspaceId);
  const [formProjectId, setFormProjectId] = useState("");
  const resolvedProjectId = issue?.projectId ?? projectId ?? formProjectId;

  const boardsQuery = useBoards(resolvedProjectId || null);
  const sprintsQuery = useSprints(resolvedProjectId || null);
  const labelsQuery = useLabels(resolvedProjectId || null);
  const membersQuery = useWorkspaceMembers(workspaceId);
  const projectIssuesQuery = useIssues({ projectId: resolvedProjectId || undefined, limit: 100 });

  const createIssue = useCreateIssue();
  const updateIssue = useUpdateIssue(issue?.id ?? "");
  const createLabel = useCreateLabel(resolvedProjectId || "");
  const form = useForm<IssueFormValues>({ defaultValues: EMPTY_VALUES });
  const errors = form.formState.errors;
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState("#3b82f6");
  const isPending = createIssue.isPending || updateIssue.isPending;
  const mutationError = mode === "create" ? createIssue.error : updateIssue.error;

  useEffect(() => {
    if (!open) return;
    if (!resolvedProjectId && projectsQuery.data?.[0]) {
      setFormProjectId(projectsQuery.data[0].id);
    }
    if (mode === "edit" && issue) {
      form.reset({
        title: issue.title,
        description: issue.description ?? "",
        type: issue.type,
        status: issue.status,
        priority: issue.priority,
        assigneeId: issue.assigneeId ?? "none",
        sprintId: issue.sprintId ?? "none",
        boardId: issue.boardId ?? "none",
        parentId: issue.parentId ?? "none",
        storyPoints: issue.storyPoints != null ? String(issue.storyPoints) : "",
        startDate: toDateInput(issue.startDate),
        dueDate: toDateInput(issue.dueDate),
      });
      setSelectedLabelIds(issue.labels.map((label) => label.id));
    } else {
      form.reset({
        ...EMPTY_VALUES,
        type: preset?.type ?? "task",
        status: preset?.status ?? "todo",
        boardId: preset?.boardId ?? "none",
        parentId: preset?.parentId ?? "none",
        sprintId: preset?.sprintId ?? "none",
      });
      setSelectedLabelIds([]);
    }
    setNewLabelName("");
  }, [open, mode, issue, preset, form, resolvedProjectId, projectsQuery.data]);

  function toggleLabel(labelId: string) {
    setSelectedLabelIds((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId],
    );
  }

  function handleCreateLabel() {
    const name = newLabelName.trim();
    if (!name || !resolvedProjectId) return;
    createLabel.mutate(
      { name, color: newLabelColor },
      {
        onSuccess: (label) => {
          setSelectedLabelIds((prev) => (prev.includes(label.id) ? prev : [...prev, label.id]));
          setNewLabelName("");
        },
      },
    );
  }

  function handleSubmit(values: IssueFormValues) {
    const common = {
      title: values.title,
      description: values.description || undefined,
      type: values.type,
      status: values.status,
      priority: values.priority,
      assigneeId: values.assigneeId !== "none" ? values.assigneeId : null,
      sprintId: values.sprintId !== "none" ? values.sprintId : null,
      parentId: values.parentId !== "none" ? values.parentId : null,
      labelIds: selectedLabelIds,
      storyPoints: values.storyPoints === "" ? null : Number(values.storyPoints),
      startDate: values.startDate || null,
      dueDate: values.dueDate || null,
    };

    if (mode === "create") {
      if (!resolvedProjectId) return;
      const parsed = createIssueSchema.safeParse({
        ...common,
        projectId: resolvedProjectId,
        boardId: values.boardId !== "none" ? values.boardId : preset?.boardId,
      });
      if (!parsed.success) {
        for (const issueError of parsed.error.issues) {
          form.setError(issueError.path.join(".") as keyof IssueFormValues, {
            message: issueError.message,
          });
        }
        return;
      }
      createIssue.mutate(parsed.data, {
        onSuccess: (created) => {
          onCreated?.(created);
          onOpenChange(false);
        },
      });
      return;
    }

    if (!issue) return;
    const parsed = updateIssueSchema.safeParse({
      ...common,
      boardId: values.boardId !== "none" ? values.boardId : null,
    });
    if (!parsed.success) {
      for (const issueError of parsed.error.issues) {
        form.setError(issueError.path.join(".") as keyof IssueFormValues, {
          message: issueError.message,
        });
      }
      return;
    }
    updateIssue.mutate(parsed.data, { onSuccess: () => onOpenChange(false) });
  }

  const parentCandidates = (projectIssuesQuery.data?.items ?? []).filter(
    (candidate) => candidate.id !== issue?.id && candidate.type !== "subtask",
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "create"
              ? preset?.parentId
                ? "Create subtask"
                : "Create issue"
              : "Edit issue"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Fill in the details — you can refine everything later."
              : "Update issue fields. Changes are saved to the server."}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          {!projectId && mode === "create" && !issue ? (
            <FormField label="Project">
              <Select value={resolvedProjectId} onValueChange={setFormProjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {(projectsQuery.data ?? []).map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name} ({project.key})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          ) : null}

          <FormField label="Title" htmlFor="issue-title" error={errors.title?.message}>
            <Input
              id="issue-title"
              placeholder="Issue title"
              autoFocus
              {...form.register("title")}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <FormField label="Type" error={errors.type?.message}>
              <Controller
                control={form.control}
                name="type"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_TYPES.map((type) => (
                        <SelectItem key={type} value={type} className="capitalize">
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Status" error={errors.status?.message}>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {ISSUE_STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Priority" error={errors.priority?.message}>
              <Controller
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_PRIORITIES.map((priority) => (
                        <SelectItem key={priority} value={priority}>
                          {ISSUE_PRIORITY_LABELS[priority]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Story points" error={errors.storyPoints?.message}>
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="—"
                {...form.register("storyPoints")}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Assignee" error={errors.assigneeId?.message}>
              <Controller
                control={form.control}
                name="assigneeId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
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
            <FormField label="Sprint" error={errors.sprintId?.message}>
              <Controller
                control={form.control}
                name="sprintId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="No sprint" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No sprint</SelectItem>
                      {(sprintsQuery.data ?? []).map((sprint) => (
                        <SelectItem key={sprint.id} value={sprint.id}>
                          {sprint.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Board" error={errors.boardId?.message}>
              <Controller
                control={form.control}
                name="boardId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="No board" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No board</SelectItem>
                      {(boardsQuery.data ?? []).map((board) => (
                        <SelectItem key={board.id} value={board.id}>
                          {board.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Parent issue" error={errors.parentId?.message}>
              <Controller
                control={form.control}
                name="parentId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="No parent" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No parent</SelectItem>
                      {parentCandidates.map((candidate) => (
                        <SelectItem key={candidate.id} value={candidate.id}>
                          {candidate.issueKey} — {candidate.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start date" error={errors.startDate?.message}>
              <Input type="date" {...form.register("startDate")} />
            </FormField>
            <FormField label="Due date" error={errors.dueDate?.message}>
              <Input type="date" {...form.register("dueDate")} />
            </FormField>
          </div>

          <FormField label="Labels">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(labelsQuery.data ?? []).map((label) => {
                  const selected = selectedLabelIds.includes(label.id);
                  return (
                    <button
                      key={label.id}
                      type="button"
                      onClick={() => toggleLabel(label.id)}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium text-white transition-opacity",
                        !selected && "opacity-40 hover:opacity-70",
                      )}
                      style={{ backgroundColor: label.color }}
                    >
                      {label.name}
                    </button>
                  );
                })}
                {(labelsQuery.data ?? []).length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    No labels yet — create one below.
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                  placeholder="New label name"
                  className="h-8 max-w-44"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreateLabel();
                    }
                  }}
                />
                <Input
                  type="color"
                  value={newLabelColor}
                  onChange={(e) => setNewLabelColor(e.target.value)}
                  className="h-8 w-12 p-1"
                  aria-label="Label color"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!newLabelName.trim() || createLabel.isPending}
                  onClick={handleCreateLabel}
                >
                  <Plus className="size-3.5" />
                  Label
                </Button>
              </div>
            </div>
          </FormField>

          <FormField label="Description" error={errors.description?.message}>
            <Textarea
              rows={4}
              placeholder="Add details, acceptance criteria, links…"
              {...form.register("description")}
            />
          </FormField>

          {mutationError ? (
            <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {getErrorMessage(mutationError)}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || (mode === "create" && !resolvedProjectId)}>
              {isPending ? <Spinner /> : null}
              {mode === "create" ? "Create issue" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
