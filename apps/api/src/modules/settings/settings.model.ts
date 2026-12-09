import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const settingsSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    emailNotifications: { type: Boolean, default: true },
    pushNotifications: { type: Boolean, default: true },
    weeklyDigest: { type: Boolean, default: false },
    theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
  },
  { timestamps: true },
);
applyToJSON(settingsSchema);
export const UserSettings =
  mongoose.models.UserSettings || mongoose.model("UserSettings", settingsSchema);
export type UserSettingsDoc = InstanceType<typeof UserSettings>;
