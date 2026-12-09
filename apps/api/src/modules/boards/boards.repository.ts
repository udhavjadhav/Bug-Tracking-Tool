import { createRepository } from "../../utils/baseRepository";
import { Board } from "./boards.model";
import { BoardColumn } from "./boardColumns.model";

export const boardRepository = {
  ...createRepository(Board),
  findByProject: (projectId: string) => Board.find({ projectId }),
};

export const boardColumnRepository = {
  ...createRepository(BoardColumn),
  findByBoard: (boardId: string) =>
    BoardColumn.find({ boardId }).sort({ position: 1, createdAt: 1 }),
  findInBoard: (boardId: string, columnId: string) =>
    BoardColumn.findOne({ _id: columnId, boardId }),
};
