/* eslint-disable @typescript-eslint/no-explicit-any */
import { ApiError } from "../../utils/ApiError";
import { userToDTO } from "../../utils/mappers";
import { userRepository } from "./users.repository";

const ALLOWED = ["name", "avatarUrl"];

export const usersService = {
  async getMe(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.unauthorized("Session expired, please log in again");
    return userToDTO(user);
  },

  async updateMe(userId: string, input: Record<string, any>) {
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED) if (key in input) data[key] = input[key];
    const user = await userRepository.updateById(userId, data);
    if (!user) throw ApiError.unauthorized("Session expired, please log in again");
    return userToDTO(user);
  },
};
