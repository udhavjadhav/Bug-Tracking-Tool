import * as React from "react";
import { useDraggable } from "@dnd-kit/core";
import {
  AlertTriangle,
  Bookmark,
  Bug,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  CornerDownRight,
  Equal,
  Flag,
  ListTree,
  MoreHorizontal,
  SquareCheck,
  type LucideIcon,
} from "lucide-react";
import type { Issue, IssuePriority, IssueType } from "@frugal/shared-types";
import { ISSUE_PRIORITIES, ISSUE_PRIORITY_LABELS } from "@frugal/shared-types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/shared";
import { cn, formatDate } from "@/lib/utils";

export const TYPE_ICONS: Record<IssueType, { icon: LucideIcon; className: string }> = {
  task: { icon: SquareCheck, className: "text-blue-600" },
  story: { icon: Bookmark, className: "text-emerald-600" },
  bug: { icon: Bug, className: "text-red-500" },
  epic: { icon: Flag, className: "text-violet-600" },
  subtask: { icon: CornerDownRight, className: "text-sky-600" },
};

export const PRIORITY_ICONS: Record<IssuePriority, { icon: LucideIcon; className: string }> = {
  lowest: { icon: ChevronsDown, className: "text-slate-400" },
  low: { icon: ChevronDown, className: "text-sky-500" },
  medium: { icon: Equal, className: "text-amber-500" },
  high: { icon: ChevronUp, className: "text-orange-500" },
  highest: { icon: ChevronsUp, className: "text-red-500" },
};

interface IssueCardProps {
  issue: Issue;
  subtaskTotal?: number;
  subtaskDone?: number;
  onOpen: (issueId: string) => void;
  onAssignToMe: (issueId: string) => void;
  onSetPriority: (issueId: string, priority: IssuePriority) => void;
  onDelete: (issue: Issue) => void;
}

export const IssueCard = React.memo(function IssueCard({
  issue,
  subtaskTotal = 0,
  subtaskDone = 0,
  onOpen,
  onAssignToMe,
  onSetPriority,
  onDelete,
}: IssueCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: issue.id,
    data: { issue },
  });

  const TypeIcon = TYPE_ICONS[issue.type];
  const PriorityIcon = PRIORITY_ICONS[issue.priority];
  const isOverdue =
    issue.dueDate && issue.status !== "done" && new Date(issue.dueDate).getTime() < Date.now();

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(issue.id)}
      className={cn(
        "group cursor-grab rounded-lg border border-neutral-200 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-all hover:border-neutral-300 hover:shadow-sm active:cursor-grabbing",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex items-start gap-1">
        <p className="min-w-0 flex-1 text-sm leading-snug text-neutral-800 line-clamp-3">
          {issue.title}
        </p>
        <div
          className="-mr-1 -mt-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-6 text-neutral-400 opacity-0 transition-opacity hover:text-neutral-700 group-hover:opacity-100"
                aria-label="Issue actions"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onOpen(issue.id)}>Open issue</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onAssignToMe(issue.id)}>
                Assign to me
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {ISSUE_PRIORITIES.map((priority) => {
                const Icon = PRIORITY_ICONS[priority];
                return (
                  <DropdownMenuItem
                    key={priority}
                    onSelect={() => onSetPriority(issue.id, priority)}
                  >
                    <Icon.icon className={cn("size-4", Icon.className)} />
                    Set priority: {ISSUE_PRIORITY_LABELS[priority]}
                    {issue.priority === priority ? (
                      <span className="ml-auto text-xs">✓</span>
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => onDelete(issue)}
              >
                Delete issue
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {issue.dueDate ? (
        <p
          className={cn(
            "mt-1.5 flex items-center gap-1 text-xs",
            isOverdue ? "font-medium text-red-600" : "text-neutral-500",
          )}
        >
          {formatDate(issue.dueDate)}
          {isOverdue ? <AlertTriangle className="size-3.5" /> : null}
        </p>
      ) : null}

      {issue.labels.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {issue.labels.map((label) => (
            <span
              key={label.id}
              className="rounded-full px-1.5 py-px text-[10px] font-medium text-white"
              style={{ backgroundColor: label.color }}
            >
              {label.name}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-2.5 flex items-center gap-1.5">
        <TypeIcon.icon className={cn("size-4 shrink-0", TypeIcon.className)} />
        <span className="text-xs font-medium text-neutral-500">{issue.issueKey}</span>
        {issue.storyPoints ? (
          <span
            className="rounded bg-neutral-100 px-1.5 py-px text-[11px] font-semibold text-neutral-600"
            title="Story points"
          >
            {issue.storyPoints}
          </span>
        ) : null}
        {subtaskTotal > 0 ? (
          <span className="flex items-center gap-0.5 text-[11px] text-neutral-500" title="Subtasks">
            <ListTree className="size-3.5" />
            {subtaskDone}/{subtaskTotal}
          </span>
        ) : null}
        <span className="flex-1" />
        <PriorityIcon.icon
          className={cn("size-4 shrink-0", PriorityIcon.className)}
          aria-label={`Priority: ${ISSUE_PRIORITY_LABELS[issue.priority]}`}
        />
        <UserAvatar user={issue.assignee ?? null} name={issue.assignee?.name} className="size-6" />
      </div>
    </div>
  );
});
