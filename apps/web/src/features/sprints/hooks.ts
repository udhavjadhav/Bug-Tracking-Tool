import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Sprint } from "@frugal/shared-types";
import type { CreateSprintInput, UpdateSprintInput } from "@frugal/shared-validation";
import { deleteData, patchData, postData } from "@/lib/apiClient";

function invalidateSprints(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ["sprints"] });
  void queryClient.invalidateQueries({ queryKey: ["sprint-report"] });
}

export function useCreateSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: CreateSprintInput) => postData<Sprint>("/sprints", values),
    onSuccess: () => invalidateSprints(queryClient),
  });
}

export function useUpdateSprint(sprintId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: UpdateSprintInput) => patchData<Sprint>(`/sprints/${sprintId}`, values),
    onSuccess: () => invalidateSprints(queryClient),
  });
}

export function useDeleteSprint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sprintId: string) => deleteData<{ id: string }>(`/sprints/${sprintId}`),
    onSuccess: () => {
      invalidateSprints(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["issues"] });
      void queryClient.invalidateQueries({ queryKey: ["board-issues"] });
    },
  });
}
