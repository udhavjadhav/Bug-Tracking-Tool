/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Board as BoardDTO } from "@frugal/shared-types";
import { assertWorkspaceNotViewer, getBoardForUser, getProjectForUser } from "../../utils/access";
import { ApiError } from "../../utils/ApiError";
import { boardToDTO, columnToDTO } from "../../utils/mappers";
import { Issue } from "../issues/issues.model";
import { Board } from "./boards.model";
import { BoardColumn } from "./boardColumns.model";
import { boardColumnRepository, boardRepository } from "./boards.repository";

export const DEFAULT_COLUMNS = [
  { title: "Backlog", status: "backlog", position: 0 },
  { title: "Todo", status: "todo", position: 1 },
  { title: "In Progress", status: "in-progress", position: 2 },
  { title: "In Review", status: "in-review", position: 3 },
  { title: "Done", status: "done", position: 4 },
];

function statusFromTitle(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("progress")) return "in-progress";
  if (t.includes("review")) return "in-review";
  if (t.includes("done")) return "done";
  if (t.includes("todo")) return "todo";
  return "backlog";
}

export function normalizeColumns(columns: any[]) {
  return columns.map((c, i) => {
    const title = c.title ?? c.name ?? `Column ${i + 1}`;
    return { title, status: c.status ?? statusFromTitle(title), position: c.position ?? i };
  });
}

async function withColumns(board: any): Promise<BoardDTO> {
  const columns = await boardColumnRepository.findByBoard(board._id.toString());
  return { ...boardToDTO(board), columns: columns.map(columnToDTO) } as BoardDTO;
}

export const boardsService = {
  async list(userId: string, projectId: string) {
    await getProjectForUser(userId, projectId);
    const docs = await boardRepository.findByProject(projectId);
    return Promise.all(docs.map(withColumns));
  },

  async create(userId: string, input: Record<string, any>) {
    const project = await getProjectForUser(userId, String(input.projectId));
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const doc = await Board.create({ projectId: project._id, name: input.name ?? "Main Board" });
    const columns =
      Array.isArray(input.columns) && input.columns.length > 0
        ? normalizeColumns(input.columns)
        : DEFAULT_COLUMNS;
    await BoardColumn.insertMany(columns.map((c) => ({ boardId: doc._id, ...c })));
    return withColumns(doc);
  },

  async getById(userId: string, id: string) {
    const { board } = await getBoardForUser(userId, id);
    return withColumns(board);
  },

  async update(userId: string, id: string, input: Record<string, any>) {
    const { board, project } = await getBoardForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    if (input.name !== undefined) board.name = input.name;
    await board.save();
    return withColumns(board);
  },

  async remove(userId: string, id: string) {
    const { board, project } = await getBoardForUser(userId, id);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    await Issue.updateMany({ boardId: board._id }, { $unset: { boardId: "" } });
    await BoardColumn.deleteMany({ boardId: board._id });
    await board.deleteOne();
    return { id };
  },

  async createColumn(userId: string, boardId: string, input: Record<string, any>) {
    const { board, project } = await getBoardForUser(userId, boardId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const last = await BoardColumn.findOne({ boardId: board._id })
      .sort({ position: -1 })
      .select("position");
    const doc = await BoardColumn.create({
      boardId: board._id,
      title: input.title,
      status: input.status,
      position: (last?.position ?? -1) + 1,
    });
    return columnToDTO(doc);
  },

  async updateColumn(
    userId: string,
    boardId: string,
    columnId: string,
    input: Record<string, any>,
  ) {
    const { board, project } = await getBoardForUser(userId, boardId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const column = await boardColumnRepository.findInBoard(board._id.toString(), columnId);
    if (!column) throw ApiError.notFound("Column not found");

    const oldStatus = column.status;
    if (input.title !== undefined) column.title = input.title;
    if (input.status !== undefined && input.status !== oldStatus) {
      const others = await BoardColumn.find({
        boardId: board._id,
        _id: { $ne: column._id },
        status: oldStatus,
      });
      if (others.length === 0) {
        await Issue.updateMany(
          { boardId: board._id, status: oldStatus },
          { $set: { status: input.status } },
        );
      }
      column.status = input.status;
    }
    await column.save();
    return columnToDTO(column);
  },

  async deleteColumn(userId: string, boardId: string, columnId: string, targetColumnId?: string) {
    const { board, project } = await getBoardForUser(userId, boardId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const column = await boardColumnRepository.findInBoard(board._id.toString(), columnId);
    if (!column) throw ApiError.notFound("Column not found");

    const columns = await boardColumnRepository.findByBoard(board._id.toString());
    if (columns.length <= 1) {
      throw ApiError.badRequest("Cannot delete the only column on a board");
    }
    let target = targetColumnId
      ? columns.find((c) => c._id.toString() === targetColumnId)
      : undefined;
    if (targetColumnId && !target) {
      throw ApiError.badRequest("Target column not found on this board");
    }
    if (!target) target = columns.find((c) => c._id.toString() !== columnId);

    const sameStatusRemains = columns.some(
      (c) => c._id.toString() !== columnId && c.status === column.status,
    );
    if (!sameStatusRemains && target) {
      await Issue.updateMany(
        { boardId: board._id, status: column.status },
        { $set: { status: target.status } },
      );
    }
    await column.deleteOne();
    return { id: columnId, movedToColumnId: target?._id.toString() ?? null };
  },

  async reorderColumns(userId: string, boardId: string, columnIds: string[]) {
    const { board, project } = await getBoardForUser(userId, boardId);
    await assertWorkspaceNotViewer(userId, project.workspaceId.toString());
    const columns = await boardColumnRepository.findByBoard(board._id.toString());
    const ids = new Set(columns.map((c) => c._id.toString()));
    if (columnIds.length !== columns.length || columnIds.some((id) => !ids.has(id))) {
      throw ApiError.badRequest("columnIds must include every column on the board exactly once");
    }
    await Promise.all(
      columnIds.map((id, index) =>
        BoardColumn.updateOne({ _id: id, boardId: board._id }, { $set: { position: index } }),
      ),
    );
    const updated = await boardColumnRepository.findByBoard(board._id.toString());
    return updated.map(columnToDTO);
  },
};
