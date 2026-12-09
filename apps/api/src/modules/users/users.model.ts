import mongoose, { Schema } from "mongoose";
import { applyToJSON } from "../../utils/mappers";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String },
    emailVerifiedAt: { type: Date },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date },
  },
  { timestamps: true },
);
applyToJSON(userSchema);
export const User = mongoose.models.User || mongoose.model("User", userSchema);
export type UserDoc = InstanceType<typeof User>;
