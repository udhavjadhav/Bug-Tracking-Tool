import { createRepository } from "../../utils/baseRepository";
import { UserSettings } from "./settings.model";

export const settingsRepository = {
  ...createRepository(UserSettings),
  findByUserId: (userId: string) => UserSettings.findOne({ userId }),
};
