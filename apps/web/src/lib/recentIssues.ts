import type { Issue } from "@frugal/shared-types";

const KEY = "frugal-recent-issues";
const MAX_RECENT = 8;

export interface RecentIssueRef {
  id: string;
  issueKey: string;
  title: string;
  status: Issue["status"];
  type: Issue["type"];
}

export function recordRecentIssue(issue: Issue): void {
  try {
    const raw = localStorage.getItem(KEY);
    const list: RecentIssueRef[] = raw ? (JSON.parse(raw) as RecentIssueRef[]) : [];
    const next: RecentIssueRef[] = [
      {
        id: issue.id,
        issueKey: issue.issueKey,
        title: issue.title,
        status: issue.status,
        type: issue.type,
      },
      ...list.filter((entry) => entry.id !== issue.id),
    ].slice(0, MAX_RECENT);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable (private mode etc.) — recents are best-effort
  }
}

export function getRecentIssues(): RecentIssueRef[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RecentIssueRef[]) : [];
  } catch {
    return [];
  }
}

export function clearRecentIssues(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
