import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Project, ProjectMember, WorkspaceMember } from "@frugal/shared-types";
import type {
  CreateProjectInput,
  CreateProjectMemberInput,
  UpdateProjectInput,
  UpdateProjectMemberInput,
} from "@frugal/shared-validation";
import { deleteData, getData, patchData, postData } from "@/lib/apiClient";

export function useProjects(workspaceId?: string | null) {
  return useQuery({
    queryKey: ["projects", workspaceId ?? "all"],
    queryFn: () =>
      getData<Project[]>(workspaceId ? `/projects?workspaceId=${workspaceId}` : "/projects"),
    enabled: Boolean(workspaceId),
  });
}

export function useProject(projectId?: string) {
  return useQuery({
    queryKey: ["project", projectId],
    queryFn: () => getData<Project>(`/projects/${projectId}`),
    enabled: Boolean(projectId),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateProjectInput) => postData<Project>("/projects", values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useUpdateProject(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateProjectInput) => patchData<Project>(`/projects/${projectId}`, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => deleteData<{ id: string }>(`/projects/${projectId}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useWorkspaceMembers(workspaceId?: string | null) {
  return useQuery({
    queryKey: ["workspace-members", workspaceId],
    queryFn: () => getData<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`),
    enabled: Boolean(workspaceId),
  });
}

export function useProjectMembers(projectId?: string) {
  return useQuery({
    queryKey: ["project-members", projectId],
    queryFn: () => getData<ProjectMember[]>(`/projects/${projectId}/members`),
    enabled: Boolean(projectId),
  });
}

export function useAddProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateProjectMemberInput) =>
      postData<ProjectMember>(`/projects/${projectId}/members`, values),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["project-members", projectId] }),
  });
}

export function useUpdateProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, values }: { memberId: string; values: UpdateProjectMemberInput }) =>
      patchData<ProjectMember>(`/projects/${projectId}/members/${memberId}`, values),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["project-members", projectId] }),
  });
}

export function useRemoveProjectMember(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      deleteData<{ id: string }>(`/projects/${projectId}/members/${memberId}`),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["project-members", projectId] }),
  });
}
