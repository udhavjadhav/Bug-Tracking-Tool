/* eslint-disable @typescript-eslint/no-explicit-any */
import { settingsToDTO } from "../../utils/mappers";
import { UserSettings } from "./settings.model";

const ALLOWED = ["emailNotifications", "pushNotifications", "weeklyDigest", "theme"];

export const settingsService = {
  async getMine(userId: string) {
    let doc = await UserSettings.findOne({ userId });
    if (!doc) doc = await UserSettings.create({ userId });
    return settingsToDTO(doc);
  },

  async updateMine(userId: string, input: Record<string, any>) {
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED) if (key in input) data[key] = input[key];
    const doc = await UserSettings.findOneAndUpdate(
      { userId },
      { $set: data },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
    return settingsToDTO(doc);
  },
};
