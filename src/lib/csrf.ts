import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request } from "express";

export function ensureCsrfToken(req: Request): string {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString("base64url");
  }
  return req.session.csrfToken;
}

export function rotateCsrfToken(req: Request): string {
  req.session.csrfToken = randomBytes(32).toString("base64url");
  return req.session.csrfToken;
}

export function isValidCsrfToken(req: Request): boolean {
  const expected = req.session.csrfToken;
  if (!expected) return false;

  const headerToken = req.get("x-csrf-token");
  const bodyToken = typeof req.body?._csrf === "string" ? req.body._csrf : undefined;
  const received = headerToken ?? bodyToken;
  if (!received) return false;

  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length) return false;

  return timingSafeEqual(expectedBuffer, receivedBuffer);
}
