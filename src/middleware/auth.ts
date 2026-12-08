import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { AppError } from "../lib/errors";
import { loadSessionUser } from "../services/auth.service";

export async function attachCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.session.userId) {
      next();
      return;
    }

    const user = await loadSessionUser(req.session.userId);
    if (!user) {
      req.session.destroy(() => undefined);
      next();
      return;
    }

    req.currentUser = user;
    res.locals.currentUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser) {
    if (req.method === "GET") {
      req.session.returnTo = req.originalUrl;
    }
    res.redirect("/login");
    return;
  }
  next();
}

export function guestOnly(req: Request, res: Response, next: NextFunction): void {
  if (req.currentUser) {
    res.redirect("/dashboard");
    return;
  }
  next();
}

export function requirePasswordChanged(req: Request, res: Response, next: NextFunction): void {
  if (!req.currentUser?.mustChangePassword) {
    next();
    return;
  }

  const allowedPaths = ["/conta/senha", "/logout"];
  if (allowedPaths.includes(req.path)) {
    next();
    return;
  }

  res.redirect("/conta/senha");
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.currentUser) {
      res.redirect("/login");
      return;
    }

    if (!roles.includes(req.currentUser.role)) {
      next(new AppError("Você não tem permissão para acessar esta área.", 403, "FORBIDDEN"));
      return;
    }

    next();
  };
}

export const requireAdmin = requireRole("ADMIN");
export const requireEditor = requireRole("ADMIN", "EDITOR");
