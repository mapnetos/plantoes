import type { Request } from "express";
import type { User } from "@prisma/client";
import { LOGIN_LOCK_MINUTES, MAX_LOGIN_ATTEMPTS } from "../config/constants";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { hashPassword, verifyPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import type { SessionUser } from "../types/express";
import type { LoginInput } from "../lib/validation";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function destroySession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export async function loadSessionUser(userId: string): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) return null;
  return toSessionUser(user);
}

export async function login(
  req: Request,
  input: LoginInput,
  ip: string | undefined,
): Promise<SessionUser> {
  const email = normalizeEmail(input.email);
  const user = await prisma.user.findUnique({ where: { email } });

  const genericError = new AppError("E-mail ou senha inválidos.", 401, "INVALID_CREDENTIALS");

  if (!user || !user.active) {
    await recordAudit(req, {
      action: "LOGIN_FAILED",
      entity: "User",
      details: { email, reason: "not_found_or_inactive", ip },
      userEmail: email,
    });
    throw genericError;
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    const remainingMs = user.lockedUntil.getTime() - now.getTime();
    const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
    throw new AppError(
      `Muitas tentativas de login. Tente novamente em ${remainingMinutes} minuto(s).`,
      429,
      "ACCOUNT_LOCKED",
    );
  }

  const passwordOk = await verifyPassword(input.password, user.passwordHash);

  if (!passwordOk) {
    const attempts = user.failedLoginCount + 1;
    const shouldLock = attempts >= MAX_LOGIN_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60 * 1000)
      : null;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: shouldLock ? 0 : attempts,
        lockedUntil,
      },
    });

    await recordAudit(req, {
      action: "LOGIN_FAILED",
      entity: "User",
      entityId: user.id,
      details: { email, reason: shouldLock ? "locked" : "wrong_password", ip },
      userEmail: email,
    });

    if (shouldLock) {
      throw new AppError(
        `Muitas tentativas de login. A conta foi bloqueada por ${LOGIN_LOCK_MINUTES} minutos.`,
        429,
        "ACCOUNT_LOCKED",
      );
    }

    throw genericError;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: now,
    },
  });

  await regenerateSession(req);
  req.session.userId = user.id;
  req.session.csrfToken = undefined;
  req.session.flash = undefined;
  await saveSession(req);

  const sessionUser = toSessionUser(user);
  req.currentUser = sessionUser;

  await recordAudit(req, {
    action: "LOGIN_SUCCESS",
    entity: "User",
    entityId: user.id,
    details: { ip },
    userEmail: user.email,
  });

  return sessionUser;
}

export async function logout(req: Request): Promise<void> {
  await recordAudit(req, { action: "LOGOUT", entity: "User", entityId: req.session.userId });
  await destroySession(req);
}

export async function changeOwnPassword(
  req: Request,
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) {
    throw new AppError("Usuário não encontrado ou inativo.", 404, "USER_NOT_FOUND");
  }

  const currentOk = await verifyPassword(currentPassword, user.passwordHash);
  if (!currentOk) {
    await recordAudit(req, {
      action: "PASSWORD_CHANGE_FAILED",
      entity: "User",
      entityId: user.id,
      details: { reason: "wrong_current_password" },
    });
    throw new AppError("A senha atual está incorreta.", 400, "WRONG_CURRENT_PASSWORD");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      mustChangePassword: false,
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  await recordAudit(req, {
    action: "PASSWORD_CHANGED",
    entity: "User",
    entityId: user.id,
  });
}
