/* eslint-disable @typescript-eslint/no-explicit-any */
import { assertWorkspaceNotViewer, getProjectForUser } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { labelToDTO } from "../../utils/mappers";
import { Issue } from "../issues/issues.model";
import { Label } from "./label.model";
import { labelRepository } from "./labels.repository";

const COLOR_PALETTE = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4",
  "#3b82f6", "#8b5cf6", "#ec4899", "#64748b",
];

function colorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return COLOR_PALETTE[hash % COLOR_PALETTE.length];
}

export const labelsService = {
  async list(userId: string, projectId: string) {
    await getProjectForUser(userId, projectId);
    const docs = await labelRepository.findByProject(projectId);
    return docs.map(labelToDTO);
  },

  async create(userId: string, projectId: string, input: Record<string, any>) {
    const project = await getProjectForUser(userId, projectId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const name = String(input.name).trim();
    const existing = await labelRepository.findByName(projectId, name);
    if (existing) return labelToDTO(existing);
    const doc = await Label.create({
      projectId: project._id,
      name,
      color: input.color || colorForName(name),
    });
    return labelToDTO(doc);
  },

  async remove(userId: string, projectId: string, labelId: string) {
    const project = await getProjectForUser(userId, projectId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Label.findOne({ _id: labelId, projectId: project._id });
    if (!doc) throw ApiError.notFound("Label not found");
    await Issue.updateMany(
      { projectId: project._id, labels: doc._id },
      { $pull: { labels: doc._id } },
    );
    await doc.deleteOne();
    return { id: labelId };
  },
};
