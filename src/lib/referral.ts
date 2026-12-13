import { randomBytes } from "node:crypto";

export function createReferralCode(): string {
  return `RH-${randomBytes(6).toString("hex").toUpperCase()}`;
}
