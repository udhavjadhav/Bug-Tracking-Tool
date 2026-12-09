import { createRepository } from "../../utils/baseRepository";
import { Workspace } from "./workspaces.model";

export const workspaceRepository = {
  ...createRepository(Workspace),
  findBySlug: (slug: string) => Workspace.findOne({ slug }),
  findByIds: (ids: string[]) => Workspace.find({ _id: { $in: ids } }),
};
