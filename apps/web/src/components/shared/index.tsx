import * as React from "react";
import {
  AlertCircle,
  BookOpen,
  Bug,
  CircleDot,
  CornerDownRight,
  Flag,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import type { IssuePriority, IssueStatus, IssueType, User } from "@frugal/shared-types";
import { ISSUE_PRIORITY_LABELS, ISSUE_STATUS_LABELS } from "@frugal/shared-types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, getInitials } from "@/lib/utils";

/* ---------- Page header ---------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* ---------- Loading / empty / error states ---------- */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-4 animate-spin", className)} />;
}

export function LoadingState({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center">
      <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-medium">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
      <AlertCircle className="mb-3 size-6 text-destructive" />
      <h3 className="text-sm font-medium">Something went wrong</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/* ---------- Confirm dialog ---------- */

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  loading = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={loading} onClick={() => void onConfirm()}>
            {loading ? <Spinner /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Form field ---------- */

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/* ---------- User avatar ---------- */

const AVATAR_COLORS = [
  "bg-emerald-600",
  "bg-violet-600",
  "bg-orange-500",
  "bg-sky-600",
  "bg-rose-500",
  "bg-teal-600",
  "bg-indigo-600",
  "bg-amber-600",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function UserAvatar({
  user,
  name,
  className,
}: {
  user?: User | null;
  name?: string;
  className?: string;
}) {
  const displayName = name ?? user?.name ?? "Unknown";
  return (
    <Avatar className={cn("size-6", className)}>
      {user?.avatarUrl ? <AvatarImage src={user.avatarUrl} alt={displayName} /> : null}
      <AvatarFallback
        className={cn("text-[10px] font-semibold text-white", avatarColor(displayName))}
      >
        {getInitials(displayName)}
      </AvatarFallback>
    </Avatar>
  );
}

/* ---------- Issue badges & icons ---------- */

const STATUS_VARIANTS: Record<IssueStatus, "default" | "secondary" | "outline"> = {
  backlog: "outline",
  todo: "secondary",
  "in-progress": "default",
  "in-review": "secondary",
  done: "outline",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return <Badge variant={STATUS_VARIANTS[status]}>{ISSUE_STATUS_LABELS[status]}</Badge>;
}

const PRIORITY_DOT: Record<IssuePriority, string> = {
  lowest: "bg-slate-400",
  low: "bg-sky-500",
  medium: "bg-amber-500",
  high: "bg-orange-500",
  highest: "bg-red-500",
};

export function PriorityBadge({ priority }: { priority: IssuePriority }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <span className={cn("size-1.5 rounded-full", PRIORITY_DOT[priority])} />
      {ISSUE_PRIORITY_LABELS[priority]}
    </Badge>
  );
}

const TYPE_ICONS: Record<IssueType, LucideIcon> = {
  task: CircleDot,
  bug: Bug,
  story: BookOpen,
  epic: Flag,
  subtask: CornerDownRight,
};

export function IssueTypeIcon({ type, className }: { type: IssueType; className?: string }) {
  const Icon = TYPE_ICONS[type];
  return <Icon className={cn("size-4 text-muted-foreground", className)} aria-label={type} />;
}
