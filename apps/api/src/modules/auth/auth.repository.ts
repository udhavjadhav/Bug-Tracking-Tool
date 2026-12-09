import { createRepository } from "../../utils/baseRepository";
import { RefreshToken } from "./refreshToken.model";

export { userRepository } from "../users/users.repository";

export const refreshTokenRepository = {
  ...createRepository(RefreshToken),
  findByTokenHash: (tokenHash: string) => RefreshToken.findOne({ tokenHash }),
  findActiveByUser: (userId: string) =>
    RefreshToken.find({ userId, revokedAt: { $exists: false } }),
  revokeAllForUser: (userId: string, exceptTokenHash?: string) => {
    const filter: Record<string, unknown> = { userId, revokedAt: { $exists: false } };
    if (exceptTokenHash) filter.tokenHash = { $ne: exceptTokenHash };
    return RefreshToken.updateMany(filter, { $set: { revokedAt: new Date() } });
  },
};
