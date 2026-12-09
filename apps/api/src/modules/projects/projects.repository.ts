import { createRepository } from "../../utils/baseRepository";
import { Project } from "./projects.model";

export const projectRepository = {
  ...createRepository(Project),
  findByWorkspace: (workspaceId: string) => Project.find({ workspaceId }),
  findByWorkspaces: (workspaceIds: string[]) => Project.find({ workspaceId: { $in: workspaceIds } }),
  findByKey: (workspaceId: string, key: string) =>
    Project.findOne({ workspaceId, key: key.toUpperCase() }),
};
