import { randomBytes } from "node:crypto";

/** Token opaco para links públicos (não adivinhável). */
export function generatePublicToken(): string {
  return randomBytes(24).toString("base64url");
}
