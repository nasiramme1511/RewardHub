import { randomBytes } from "node:crypto";

export function createMembershipNumber() {
  return `RH-${randomBytes(6).toString("hex").toUpperCase()}`;
}