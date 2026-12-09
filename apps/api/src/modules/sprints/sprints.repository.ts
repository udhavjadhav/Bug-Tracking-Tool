import { createRepository } from "../../utils/baseRepository";
import { Sprint } from "./sprints.model";

export const sprintRepository = {
  ...createRepository(Sprint),
  findByProject: (projectId: string) => Sprint.find({ projectId }),
};
