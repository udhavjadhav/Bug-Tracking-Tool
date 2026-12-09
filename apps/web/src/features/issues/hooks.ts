import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ActivityEntry,
  Attachment,
  Board,
  BoardColumn,
  Comment,
  Issue,
  IssueLabel,
  IssueLink,
  MemberProfile,
  PaginatedResponse,
  Sprint,
  SprintReport,
} from "@frugal/shared-types";
import type {
  CreateAttachmentInput,
  CreateBoardInput,
  CreateColumnInput,
  CreateIssueInput,
  CreateIssueLinkInput,
  CreateLabelInput,
  MoveIssueInput,
  UpdateColumnInput,
  UpdateIssueInput,
} from "@frugal/shared-validation";
import { deleteData, getData, patchData, postData } from "@/lib/apiClient";

export interface IssueListParams {
  projectId?: string;
  boardId?: string;
  sprintId?: string;
  parentId?: string;
  labelId?: string;
  status?: string;
  priority?: string;
  type?: string;
  assigneeId?: string;
  overdue?: string;
  search?: string;
  page?: number;
  limit?: number;
}

function toQuery(params: IssueListParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== "all") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export function useIssues(params: IssueListParams) {
  return useQuery({
    queryKey: ["issues", params],
    queryFn: () => getData<PaginatedResponse<Issue>>(`/issues${toQuery(params)}`),
  });
}

/** Board-scoped issue list with its own cache key (optimistic DnD updates target this). */
export function useBoardIssues(projectId?: string | null) {
  return useQuery({
    queryKey: ["board-issues", projectId],
    queryFn: () => getData<PaginatedResponse<Issue>>(`/issues?projectId=${projectId}&limit=100`),
    enabled: Boolean(projectId),
  });
}

export function useIssue(issueId?: string) {
  return useQuery({
    queryKey: ["issue", issueId],
    queryFn: () => getData<Issue>(`/issues/${issueId}`),
    enabled: Boolean(issueId),
  });
}

function invalidateIssueQueries(queryClient: ReturnType<typeof useQueryClient>, issueId?: string) {
  void queryClient.invalidateQueries({ queryKey: ["issues"] });
  void queryClient.invalidateQueries({ queryKey: ["board-issues"] });
  void queryClient.invalidateQueries({ queryKey: ["subtasks"] });
  if (issueId) {
    void queryClient.invalidateQueries({ queryKey: ["issue", issueId] });
    void queryClient.invalidateQueries({ queryKey: ["activity", issueId] });
    void queryClient.invalidateQueries({ queryKey: ["links", issueId] });
    void queryClient.invalidateQueries({ queryKey: ["attachments", issueId] });
    void queryClient.invalidateQueries({ queryKey: ["comments", issueId] });
  }
}

export function useCreateIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateIssueInput) => postData<Issue>("/issues", values),
    onSuccess: (issue) => invalidateIssueQueries(queryClient, issue.id),
  });
}

export function useUpdateIssue(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateIssueInput) => patchData<Issue>(`/issues/${issueId}`, values),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useUpdateIssueById() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ issueId, values }: { issueId: string; values: UpdateIssueInput }) =>
      patchData<Issue>(`/issues/${issueId}`, values),
    onSuccess: (_data, variables) => invalidateIssueQueries(queryClient, variables.issueId),
  });
}

export function useDeleteIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (issueId: string) => deleteData<{ id: string }>(`/issues/${issueId}`),
    onSuccess: () => invalidateIssueQueries(queryClient),
  });
}

export function useMoveIssue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ issueId, values }: { issueId: string; values: MoveIssueInput }) =>
      postData<Issue>(`/issues/${issueId}/move`, values),
    onSuccess: (_data, variables) => invalidateIssueQueries(queryClient, variables.issueId),
  });
}

export function useWatchIssue(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (watch: boolean) =>
      watch
        ? postData<Issue>(`/issues/${issueId}/watch`)
        : deleteData<Issue>(`/issues/${issueId}/watch`),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useSubtasks(issueId?: string) {
  return useQuery({
    queryKey: ["subtasks", issueId],
    queryFn: () => getData<Issue[]>(`/issues/${issueId}/subtasks`),
    enabled: Boolean(issueId),
  });
}

export function useComments(issueId?: string) {
  return useQuery({
    queryKey: ["comments", issueId],
    queryFn: () => getData<Comment[]>(`/issues/${issueId}/comments`),
    enabled: Boolean(issueId),
  });
}

export function useAddComment(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => postData<Comment>(`/issues/${issueId}/comments`, { body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comments", issueId] });
      void queryClient.invalidateQueries({ queryKey: ["activity", issueId] });
    },
  });
}

export function useAttachments(issueId?: string) {
  return useQuery({
    queryKey: ["attachments", issueId],
    queryFn: () => getData<Attachment[]>(`/issues/${issueId}/attachments`),
    enabled: Boolean(issueId),
  });
}

export function useAddAttachment(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateAttachmentInput) =>
      postData<Attachment>(`/issues/${issueId}/attachments`, values),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useDeleteAttachment(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) =>
      deleteData<{ id: string }>(`/issues/${issueId}/attachments/${attachmentId}`),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useActivity(issueId?: string) {
  return useQuery({
    queryKey: ["activity", issueId],
    queryFn: () => getData<ActivityEntry[]>(`/issues/${issueId}/activity`),
    enabled: Boolean(issueId),
  });
}

export function useIssueLinks(issueId?: string) {
  return useQuery({
    queryKey: ["links", issueId],
    queryFn: () => getData<IssueLink[]>(`/issues/${issueId}/links`),
    enabled: Boolean(issueId),
  });
}

export function useCreateLink(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateIssueLinkInput) =>
      postData<IssueLink>(`/issues/${issueId}/links`, values),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useDeleteLink(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) =>
      deleteData<{ id: string }>(`/issues/${issueId}/links/${linkId}`),
    onSuccess: () => invalidateIssueQueries(queryClient, issueId),
  });
}

export function useLabels(projectId?: string | null) {
  return useQuery({
    queryKey: ["labels", projectId],
    queryFn: () => getData<IssueLabel[]>(`/projects/${projectId}/labels`),
    enabled: Boolean(projectId),
  });
}

export function useCreateLabel(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateLabelInput) =>
      postData<IssueLabel>(`/projects/${projectId}/labels`, values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["labels", projectId] }),
  });
}

export function useDeleteLabel(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (labelId: string) =>
      deleteData<{ id: string }>(`/projects/${projectId}/labels/${labelId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["labels", projectId] });
      invalidateIssueQueries(queryClient);
    },
  });
}

export function useSprints(projectId?: string | null) {
  return useQuery({
    queryKey: ["sprints", projectId ?? "all"],
    queryFn: () => getData<Sprint[]>(projectId ? `/sprints?projectId=${projectId}` : "/sprints"),
  });
}

export function useBoards(projectId?: string | null) {
  return useQuery({
    queryKey: ["boards", projectId],
    queryFn: () => getData<Board[]>(`/boards?projectId=${projectId}`),
    enabled: Boolean(projectId),
  });
}

export function useCreateBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateBoardInput) => postData<Board>("/boards", values),
    onSuccess: (_data, variables) =>
      void queryClient.invalidateQueries({ queryKey: ["boards", variables.projectId] }),
  });
}

export function useDeleteBoard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (boardId: string) => deleteData<{ id: string }>(`/boards/${boardId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["boards"] });
      invalidateIssueQueries(queryClient);
    },
  });
}

export function useCreateColumn(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateColumnInput) =>
      postData<BoardColumn>(`/boards/${boardId}/columns`, values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["boards"] }),
  });
}

export function useUpdateColumn(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ columnId, values }: { columnId: string; values: UpdateColumnInput }) =>
      patchData<BoardColumn>(`/boards/${boardId}/columns/${columnId}`, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["boards"] });
      invalidateIssueQueries(queryClient);
    },
  });
}

export function useDeleteColumn(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ columnId, targetColumnId }: { columnId: string; targetColumnId?: string }) =>
      deleteData<{ id: string; movedToColumnId: string | null }>(
        `/boards/${boardId}/columns/${columnId}${targetColumnId ? `?targetColumnId=${targetColumnId}` : ""}`,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["boards"] });
      invalidateIssueQueries(queryClient);
    },
  });
}

export function useStartSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: string) => postData<Sprint>(`/sprints/${sprintId}/start`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sprints"] });
      void queryClient.invalidateQueries({ queryKey: ["sprint-report"] });
    },
  });
}

export function useCompleteSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sprintId,
      moveIncompleteToBacklog,
    }: {
      sprintId: string;
      moveIncompleteToBacklog: boolean;
    }) => postData<Sprint>(`/sprints/${sprintId}/complete`, { moveIncompleteToBacklog }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sprints"] });
      void queryClient.invalidateQueries({ queryKey: ["sprint-report"] });
      invalidateIssueQueries(queryClient);
    },
  });
}

export function useSprintReport(sprintId?: string | null) {
  return useQuery({
    queryKey: ["sprint-report", sprintId],
    queryFn: () => getData<SprintReport>(`/sprints/${sprintId}/report`),
    enabled: Boolean(sprintId),
  });
}

export function useUpdateComment(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      patchData<Comment>(`/issues/${issueId}/comments/${commentId}`, { body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comments", issueId] });
      void queryClient.invalidateQueries({ queryKey: ["activity", issueId] });
    },
  });
}

export function useDeleteComment(issueId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) =>
      deleteData<{ id: string }>(`/issues/${issueId}/comments/${commentId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["comments", issueId] });
      void queryClient.invalidateQueries({ queryKey: ["activity", issueId] });
    },
  });
}

export function useMemberProfile(workspaceId?: string | null, userId?: string | null) {
  return useQuery({
    queryKey: ["member-profile", workspaceId, userId],
    queryFn: () => getData<MemberProfile>(`/workspaces/${workspaceId}/members/${userId}`),
    enabled: Boolean(workspaceId && userId),
  });
}

export function useReorderColumns(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (columnIds: string[]) =>
      postData<BoardColumn[]>(`/boards/${boardId}/columns/reorder`, { columnIds }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["boards"] }),
  });
}
