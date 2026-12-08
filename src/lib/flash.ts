import type { Request } from "express";

export type FlashType = "success" | "error" | "warning" | "info";

export interface FlashMessage {
  type: FlashType;
  message: string;
}

export function setFlash(req: Request, type: FlashType, message: string): void {
  req.session.flash = { type, message };
}

export function consumeFlash(req: Request): FlashMessage | null {
  const flash = req.session.flash ?? null;
  if (flash) {
    delete req.session.flash;
  }
  return flash;
}
