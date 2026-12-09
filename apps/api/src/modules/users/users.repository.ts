import { createRepository } from "../../utils/baseRepository";
import { User } from "./users.model";

export const userRepository = {
  ...createRepository(User),
  findByEmail: (email: string) => User.findOne({ email: email.toLowerCase() }).select("+passwordHash"),
};
