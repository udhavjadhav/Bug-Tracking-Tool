export interface IssueFilterSet {
  search: string;
  status: string;
  priority: string;
  type: string;
  assigneeId: string;
  sprintId: string;
  overdueOnly: boolean;
  mineOnly: boolean;
}

export interface SavedFilter {
  id: string;
  name: string;
  filters: IssueFilterSet;
}

const KEY = "frugal-saved-filters";

export function getSavedFilters(): SavedFilter[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SavedFilter[]) : [];
  } catch {
    return [];
  }
}

export function saveFilter(name: string, filters: IssueFilterSet): SavedFilter[] {
  const entry: SavedFilter = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    filters,
  };
  const next = [...getSavedFilters(), entry];
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function deleteSavedFilter(id: string): SavedFilter[] {
  const next = getSavedFilters().filter((f) => f.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
