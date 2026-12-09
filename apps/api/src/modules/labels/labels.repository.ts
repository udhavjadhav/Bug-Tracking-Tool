import { createRepository } from "../../utils/baseRepository";
import { Label } from "./label.model";

export const labelRepository = {
  ...createRepository(Label),
  findByProject: (projectId: string) => Label.find({ projectId }).sort({ name: 1 }),
  findByName: (projectId: string, name: string) => Label.findOne({ projectId, name }),
};
