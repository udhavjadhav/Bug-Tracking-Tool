/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Model } from "mongoose";

export function createRepository(model: Model<any>) {
  return {
    findById: (id: string) => model.findById(id),
    findOne: (filter: Record<string, unknown>) => model.findOne(filter),
    find: (
      filter: Record<string, unknown> = {},
      opts: { sort?: Record<string, unknown>; skip?: number; limit?: number } = {},
    ) =>
      model
        .find(filter)
        .sort((opts.sort ?? {}) as any)
        .skip(opts.skip ?? 0)
        .limit(opts.limit ?? 0),
    create: (data: Record<string, unknown>) => model.create(data),
    updateById: (id: string, data: Record<string, unknown>) =>
      model.findByIdAndUpdate(id, data, { new: true, runValidators: true }),
    deleteById: (id: string) => model.findByIdAndDelete(id),
    count: (filter: Record<string, unknown> = {}) => model.countDocuments(filter),
  };
}
export type BaseRepository = ReturnType<typeof createRepository>;
