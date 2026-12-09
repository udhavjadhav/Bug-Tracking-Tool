import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, Link2, Paperclip, Pencil, Plus, Trash2, X } from "lucide-react";
import type { IssueLink, IssueLinkType, IssuePriority, IssueStatus } from "@frugal/shared-types";
import {
  ISSUE_LINK_TYPES,
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
} from "@frugal/shared-types";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  ErrorState,
  FormField,
  IssueTypeIcon,
  Spinner,
  StatusBadge,
  UserAvatar,
} from "@/components/shared";
import { IssueFormDialog } from "@/features/issues/IssueFormDialog";
import {
  useActivity,
  useAddAttachment,
  useAddComment,
  useAttachments,
  useComments,
  useCreateLabel,
  useCreateLink,
  useDeleteAttachment,
  useDeleteComment,
  useDeleteIssue,
  useDeleteLink,
  useIssue,
  useIssueLinks,
  useIssues,
  useLabels,
  useSprints,
  useSubtasks,
  useUpdateComment,
  useUpdateIssue,
  useWatchIssue,
} from "@/features/issues/hooks";
import { useProject, useWorkspaceMembers } from "@/features/projects/hooks";
import { getErrorMessage } from "@/lib/apiClient";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import { recordRecentIssue } from "@/lib/recentIssues";
import { useAuthStore } from "@/stores/authStore";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t px-4 py-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function linkDirectionLabel(link: IssueLink, currentIssueId: string): string {
  const inverse = link.sourceIssueId !== currentIssueId;
  if (!inverse) {
    if (link.type === "blocks") return "blocks";
    if (link.type === "blocked-by") return "is blocked by";
    if (link.type === "duplicates") return "duplicates";
    return "relates to";
  }
  if (link.type === "blocks") return "is blocked by";
  if (link.type === "blocked-by") return "blocks";
  if (link.type === "duplicates") return "duplicates";
  return "relates to";
}

function renderCommentBody(body: string): React.ReactNode {
  const parts = body.split(/(@\[[^\]]+\])/g);
  return parts.map((part, index) =>
    part.startsWith("@[") ? (
      <span key={index} className="rounded bg-primary/10 px-1 font-medium text-primary">
        {part.slice(2, -1)}
      </span>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export function IssueDetailContent({
  issueId,
  onOpenIssue,
  onClose,
}: {
  issueId: string;
  onOpenIssue: (issueId: string) => void;
  onClose?: () => void;
}) {
  const me = useAuthStore((s) => s.user);
  const issueQuery = useIssue(issueId);
  const issue = issueQuery.data;
  const projectQuery = useProject(issue?.projectId);
  const membersQuery = useWorkspaceMembers(projectQuery.data?.workspaceId);
  const labelsQuery = useLabels(issue?.projectId);
  const sprintsQuery = useSprints(issue?.projectId);
  const subtasksQuery = useSubtasks(issueId);
  const commentsQuery = useComments(issueId);
  const attachmentsQuery = useAttachments(issueId);
  const activityQuery = useActivity(issueId);
  const linksQuery = useIssueLinks(issueId);
  const projectIssuesQuery = useIssues({ projectId: issue?.projectId, limit: 100 });
  const parentQuery = useIssue(issue?.parentId ?? undefined);

  const update = useUpdateIssue(issueId);
  const watch = useWatchIssue(issueId);
  const deleteIssue = useDeleteIssue();
  const addComment = useAddComment(issueId);
  const updateComment = useUpdateComment(issueId);
  const deleteComment = useDeleteComment(issueId);
  const addAttachment = useAddAttachment(issueId);
  const deleteAttachment = useDeleteAttachment(issueId);
  const createLink = useCreateLink(issueId);
  const deleteLink = useDeleteLink(issueId);
  const createLabel = useCreateLabel(issue?.projectId ?? "");

  const [titleDraft, setTitleDraft] = useState("");
  const [descDraft, setDescDraft] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [deleteCommentTarget, setDeleteCommentTarget] = useState<string | null>(null);
  const [linkSearch, setLinkSearch] = useState("");
  const [linkTargetId, setLinkTargetId] = useState("");
  const [linkType, setLinkType] = useState<IssueLinkType>("relates");
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState("#3b82f6");
  const [subtaskOpen, setSubtaskOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (issue) {
      setTitleDraft(issue.title);
      setDescDraft(issue.description ?? "");
    }
  }, [issue?.id]);

  useEffect(() => {
    if (issue) recordRecentIssue(issue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue?.id]);

  if (issueQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center py-16">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (issueQuery.isError || !issue) {
    return (
      <div className="p-4">
        <ErrorState
          message={issueQuery.error ? getErrorMessage(issueQuery.error) : "Issue not found."}
          onRetry={() => void issueQuery.refetch()}
        />
      </div>
    );
  }

  const isWatching = me ? issue.watchers.includes(me.id) : false;
  const members = membersQuery.data ?? [];
  const projectIssues = projectIssuesQuery.data?.items ?? [];
  const issueById = new Map(projectIssues.map((i) => [i.id, i]));
  const links = linksQuery.data ?? [];
  const linkedIds = new Set(links.flatMap((link) => [link.sourceIssueId, link.targetIssueId]));
  const linkCandidates = projectIssues.filter((candidate) => {
    if (candidate.id === issue.id || linkedIds.has(candidate.id)) return false;
    const needle = linkSearch.trim().toLowerCase();
    if (!needle) return true;
    return `${candidate.issueKey} ${candidate.title}`.toLowerCase().includes(needle);
  });
  const descDirty = descDraft !== (issue.description ?? "");

  const mentionMatch = commentBody.match(/@([\p{L}\p{N}_-]*)$/u);
  const mentionQuery = mentionMatch ? mentionMatch[1] : null;
  const mentionCandidates =
    mentionQuery !== null
      ? members
          .filter((m) => (m.user?.name ?? "").toLowerCase().includes(mentionQuery.toLowerCase()))
          .slice(0, 6)
      : [];

  function insertMention(name: string) {
    setCommentBody((prev) => prev.replace(/@([\p{L}\p{N}_-]*)$/u, `@[${name}] `));
  }

  function handleFile(file: File) {
    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("File exceeds the 5MB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const contentBase64 = result.split(",")[1] ?? "";
      addAttachment.mutate({
        fileName: file.name,
        contentBase64,
        mimeType: file.type || undefined,
      });
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-4 py-3 pr-12">
        <IssueTypeIcon type={issue.type} />
        <span className="text-sm font-semibold">{issue.issueKey}</span>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5"
          disabled={watch.isPending}
          onClick={() => watch.mutate(!isWatching)}
          title={isWatching ? "Stop watching" : "Watch this issue"}
        >
          {isWatching ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          {issue.watchers.length > 0 ? issue.watchers.length : null}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:text-destructive"
          aria-label="Delete issue"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="size-4" />
        </Button>
        {onClose ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 lg:hidden"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Title */}
        <div className="px-4 pt-4">
          <Input
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              const title = titleDraft.trim();
              if (title && title !== issue.title) update.mutate({ title });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="border-0 px-0 text-base font-semibold shadow-none focus-visible:ring-0"
            aria-label="Issue title"
          />
          {update.isError ? (
            <p className="mt-1 text-sm text-destructive">{getErrorMessage(update.error)}</p>
          ) : null}
        </div>

        {/* Meta fields */}
        <div className="grid grid-cols-2 gap-3 px-4 py-4">
          <FormField label="Status">
            <Select
              value={issue.status}
              onValueChange={(v) => update.mutate({ status: v as IssueStatus })}
              disabled={update.isPending}
            >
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
          </FormField>
          <FormField label="Priority">
            <Select
              value={issue.priority}
              onValueChange={(v) => update.mutate({ priority: v as IssuePriority })}
              disabled={update.isPending}
            >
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
          </FormField>
          <FormField label="Assignee">
            <Select
              value={issue.assigneeId ?? "none"}
              onValueChange={(v) => update.mutate({ assigneeId: v === "none" ? null : v })}
              disabled={update.isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.userId}>
                    {member.user?.name ?? member.userId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="Reporter">
            <div className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm">
              <UserAvatar
                user={issue.reporter ?? null}
                name={issue.reporter?.name}
                className="size-5"
              />
              <span className="truncate">{issue.reporter?.name ?? "Unknown"}</span>
            </div>
          </FormField>
          <FormField label="Sprint">
            <Select
              value={issue.sprintId ?? "none"}
              onValueChange={(v) => update.mutate({ sprintId: v === "none" ? null : v })}
              disabled={update.isPending}
            >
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
          </FormField>
          <FormField label="Story points">
            <Input
              key={`${issue.id}-points-${issue.storyPoints ?? ""}`}
              type="number"
              min={0}
              max={100}
              defaultValue={issue.storyPoints ?? ""}
              placeholder="—"
              onBlur={(e) => {
                const raw = e.target.value;
                const next = raw === "" ? null : Number(raw);
                if (next !== (issue.storyPoints ?? null)) update.mutate({ storyPoints: next });
              }}
            />
          </FormField>
          <FormField label="Start date">
            <Input
              key={`${issue.id}-start-${issue.startDate ?? ""}`}
              type="date"
              defaultValue={issue.startDate ? issue.startDate.slice(0, 10) : ""}
              onChange={(e) => update.mutate({ startDate: e.target.value || null })}
            />
          </FormField>
          <FormField label="Due date">
            <Input
              key={`${issue.id}-due-${issue.dueDate ?? ""}`}
              type="date"
              defaultValue={issue.dueDate ? issue.dueDate.slice(0, 10) : ""}
              onChange={(e) => update.mutate({ dueDate: e.target.value || null })}
            />
          </FormField>
        </div>

        {/* Parent */}
        <Section title="Parent issue">
          {issue.parentId && parentQuery.data ? (
            <button
              type="button"
              onClick={() => onOpenIssue(issue.parentId!)}
              className="flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
            >
              <IssueTypeIcon type={parentQuery.data.type} className="size-3.5" />
              <span className="font-medium">{parentQuery.data.issueKey}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {parentQuery.data.title}
              </span>
              <StatusBadge status={parentQuery.data.status} />
            </button>
          ) : (
            <Select
              value={issue.parentId ?? "none"}
              onValueChange={(v) => update.mutate({ parentId: v === "none" ? null : v })}
              disabled={update.isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="No parent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No parent</SelectItem>
                {projectIssues
                  .filter((candidate) => candidate.id !== issue.id && candidate.type !== "subtask")
                  .map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {candidate.issueKey} — {candidate.title}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
        </Section>

        {/* Labels */}
        <Section title="Labels">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {(labelsQuery.data ?? []).map((label) => {
                const selected = issue.labels.some((l) => l.id === label.id);
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => {
                      const ids = issue.labels.map((l) => l.id);
                      update.mutate({
                        labelIds: selected
                          ? ids.filter((id) => id !== label.id)
                          : [...ids, label.id],
                      });
                    }}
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
                  No labels in this project yet.
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Input
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="New label"
                className="h-8 max-w-40"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const name = newLabelName.trim();
                    if (!name) return;
                    createLabel.mutate(
                      { name, color: newLabelColor },
                      {
                        onSuccess: (label) =>
                          update.mutate({ labelIds: [...issue.labels.map((l) => l.id), label.id] }),
                      },
                    );
                    setNewLabelName("");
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
                onClick={() => {
                  const name = newLabelName.trim();
                  if (!name) return;
                  createLabel.mutate(
                    { name, color: newLabelColor },
                    {
                      onSuccess: (label) =>
                        update.mutate({ labelIds: [...issue.labels.map((l) => l.id), label.id] }),
                    },
                  );
                  setNewLabelName("");
                }}
              >
                <Plus className="size-3.5" />
                Label
              </Button>
            </div>
          </div>
        </Section>

        {/* Description */}
        <Section title="Description">
          <Textarea
            value={descDraft}
            onChange={(e) => setDescDraft(e.target.value)}
            rows={4}
            placeholder="Add details, acceptance criteria, links…"
          />
          {descDirty ? (
            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDescDraft(issue.description ?? "")}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={update.isPending}
                onClick={() => update.mutate({ description: descDraft })}
              >
                {update.isPending ? <Spinner /> : null}
                Save description
              </Button>
            </div>
          ) : null}
        </Section>

        {/* Subtasks */}
        <Section title="Subtasks">
          <div className="space-y-1">
            {(subtasksQuery.data ?? []).map((subtask) => (
              <button
                key={subtask.id}
                type="button"
                onClick={() => onOpenIssue(subtask.id)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                <IssueTypeIcon type={subtask.type} className="size-3.5" />
                <span className="text-xs font-medium text-muted-foreground">
                  {subtask.issueKey}
                </span>
                <span className="min-w-0 flex-1 truncate">{subtask.title}</span>
                <StatusBadge status={subtask.status} />
              </button>
            ))}
            {(subtasksQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No subtasks yet.</p>
            ) : null}
          </div>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setSubtaskOpen(true)}>
            <Plus className="size-4" />
            Add subtask
          </Button>
        </Section>

        {/* Links */}
        <Section title="Linked issues">
          <div className="space-y-1">
            {links.map((link) => {
              const otherId =
                link.sourceIssueId === issue.id ? link.targetIssueId : link.sourceIssueId;
              const other = issueById.get(otherId);
              return (
                <div
                  key={link.id}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <Link2 className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    {linkDirectionLabel(link, issue.id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenIssue(otherId)}
                    className="min-w-0 flex-1 truncate text-left font-medium hover:underline"
                  >
                    {other ? `${other.issueKey} — ${other.title}` : otherId}
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 text-destructive hover:text-destructive"
                    aria-label="Remove link"
                    disabled={deleteLink.isPending}
                    onClick={() => deleteLink.mutate(link.id)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              );
            })}
            {links.length === 0 ? (
              <p className="text-sm text-muted-foreground">No linked issues yet.</p>
            ) : null}
          </div>

          <div className="mt-3 space-y-2">
            <Input
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder="Search issues to link…"
              className="h-9"
            />
            <div className="flex gap-2">
              <Select value={linkTargetId} onValueChange={setLinkTargetId}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select issue" />
                </SelectTrigger>
                <SelectContent>
                  {linkCandidates.map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {candidate.issueKey} — {candidate.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={linkType} onValueChange={(v) => setLinkType(v as IssueLinkType)}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ISSUE_LINK_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type === "blocked-by" ? "is blocked by" : type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                disabled={!linkTargetId || createLink.isPending}
                onClick={() =>
                  createLink.mutate(
                    { targetIssueId: linkTargetId, type: linkType },
                    {
                      onSuccess: () => {
                        setLinkTargetId("");
                        setLinkSearch("");
                      },
                    },
                  )
                }
              >
                {createLink.isPending ? <Spinner /> : null}
                Link
              </Button>
            </div>
            {createLink.isError ? (
              <p className="text-sm text-destructive">{getErrorMessage(createLink.error)}</p>
            ) : null}
          </div>
        </Section>

        {/* Attachments */}
        <Section title="Attachments">
          <div className="space-y-1">
            {(attachmentsQuery.data ?? []).map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
              >
                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                <a
                  href={attachment.fileUrl}
                  download={attachment.fileName}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate font-medium hover:underline"
                >
                  {attachment.fileName}
                </a>
                <span className="text-xs text-muted-foreground">
                  {attachment.fileSize
                    ? `${Math.max(1, Math.round(attachment.fileSize / 1024))} KB`
                    : ""}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-6 text-destructive hover:text-destructive"
                  aria-label="Delete attachment"
                  disabled={deleteAttachment.isPending}
                  onClick={() => deleteAttachment.mutate(attachment.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            {(attachmentsQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No attachments yet.</p>
            ) : null}
          </div>
          <div className="mt-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent">
              <Plus className="size-4" />
              Attach file
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = "";
                }}
              />
            </label>
            <span className="ml-2 text-xs text-muted-foreground">Max 5MB</span>
          </div>
          {uploadError ? <p className="mt-2 text-sm text-destructive">{uploadError}</p> : null}
          {addAttachment.isError ? (
            <p className="mt-2 text-sm text-destructive">{getErrorMessage(addAttachment.error)}</p>
          ) : null}
        </Section>

        {/* Comments */}
        <Section title="Comments">
          <div className="space-y-3">
            {(commentsQuery.data ?? []).map((comment) => (
              <div key={comment.id} className="flex gap-2">
                <UserAvatar
                  user={comment.author ?? null}
                  name={comment.author?.name}
                  className="mt-0.5 size-6"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-medium">{comment.author?.name ?? "Unknown"}</span>{" "}
                    <span className="text-xs text-muted-foreground">
                      {formatDateTime(comment.createdAt)}
                    </span>
                  </p>
                  {editingCommentId === comment.id ? (
                    <div className="mt-1 space-y-2">
                      <Textarea
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        rows={3}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={!editDraft.trim() || updateComment.isPending}
                          onClick={() =>
                            updateComment.mutate(
                              { commentId: comment.id, body: editDraft.trim() },
                              { onSuccess: () => setEditingCommentId(null) },
                            )
                          }
                        >
                          {updateComment.isPending ? <Spinner /> : <Check className="size-3.5" />}
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCommentId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap text-sm text-foreground/90">
                        {renderCommentBody(comment.body)}
                      </p>
                      {me && comment.authorId === me.id ? (
                        <div className="mt-1 flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 gap-1 px-1.5 text-xs"
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditDraft(comment.body);
                            }}
                          >
                            <Pencil className="size-3" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 gap-1 px-1.5 text-xs text-destructive hover:text-destructive"
                            onClick={() => setDeleteCommentTarget(comment.id)}
                          >
                            <Trash2 className="size-3" />
                            Delete
                          </Button>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            ))}
            {(commentsQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No comments yet.</p>
            ) : null}
          </div>
          <div className="mt-3 space-y-2">
            <div className="relative">
              <Textarea
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                rows={3}
                placeholder="Add a comment… Type @ to mention someone"
              />
              {mentionQuery !== null && mentionCandidates.length > 0 ? (
                <div className="absolute inset-x-0 top-full z-10 mt-1 rounded-md border bg-popover p-1 shadow-md">
                  {mentionCandidates.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insertMention(member.user?.name ?? "");
                      }}
                    >
                      <UserAvatar
                        user={member.user ?? null}
                        name={member.user?.name}
                        className="size-5"
                      />
                      <span className="truncate">{member.user?.name}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            {addComment.isError ? (
              <p className="text-sm text-destructive">{getErrorMessage(addComment.error)}</p>
            ) : null}
            <div className="flex justify-end">
              <Button
                size="sm"
                disabled={!commentBody.trim() || addComment.isPending}
                onClick={() =>
                  addComment.mutate(commentBody.trim(), { onSuccess: () => setCommentBody("") })
                }
              >
                {addComment.isPending ? <Spinner /> : null}
                Comment
              </Button>
            </div>
          </div>
        </Section>

        {/* Activity */}
        <Section title="Activity">
          {activityQuery.isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner /> Loading activity…
            </p>
          ) : (
            <div className="space-y-3">
              {(activityQuery.data ?? []).map((entry) => (
                <div key={entry.id} className="flex gap-2">
                  <UserAvatar
                    user={entry.actor ?? null}
                    name={entry.actor?.name}
                    className="mt-0.5 size-6"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{entry.actor?.name ?? "Someone"}</span>{" "}
                      <span className="text-foreground/90">{entry.message}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(entry.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
              {(activityQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              ) : null}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Created {formatDate(issue.createdAt)} · Updated {formatDate(issue.updatedAt)}
          </p>
        </Section>
      </div>

      <IssueFormDialog
        open={subtaskOpen}
        onOpenChange={setSubtaskOpen}
        mode="create"
        projectId={issue.projectId}
        preset={{
          parentId: issue.id,
          type: "subtask",
          boardId: issue.boardId ?? undefined,
          status: "todo",
        }}
        onCreated={(created) => onOpenIssue(created.id)}
      />

      <ConfirmDialog
        open={Boolean(deleteCommentTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteCommentTarget(null);
        }}
        title="Delete comment"
        description="Delete this comment permanently?"
        confirmLabel="Delete comment"
        loading={deleteComment.isPending}
        onConfirm={async () => {
          if (!deleteCommentTarget) return;
          await deleteComment.mutateAsync(deleteCommentTarget);
          setDeleteCommentTarget(null);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete issue"
        description={`Delete ${issue.issueKey} permanently? Its subtasks, comments and attachments will also be removed.`}
        confirmLabel="Delete issue"
        loading={deleteIssue.isPending}
        onConfirm={async () => {
          await deleteIssue.mutateAsync(issue.id);
          setDeleteOpen(false);
          onClose?.();
        }}
      />
    </div>
  );
}

export function IssueDetailDrawer({
  issueId,
  onClose,
  onOpenIssue,
}: {
  issueId: string | null;
  onClose: () => void;
  onOpenIssue: (issueId: string) => void;
}) {
  return (
    <Dialog
      open={Boolean(issueId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="left-auto right-0 top-0 flex h-full max-h-none w-full max-w-xl translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-l p-0 data-[state=open]:animate-fade-in">
        {issueId ? (
          <IssueDetailContent issueId={issueId} onOpenIssue={onOpenIssue} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
