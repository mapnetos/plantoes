import type { Request } from "express";
import type { User } from "@prisma/client";
import { LOGIN_LOCK_MINUTES, MAX_LOGIN_ATTEMPTS } from "../config/constants";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { hashPassword, verifyPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import type { SessionUser } from "../types/express";
import type { LoginInput } from "../lib/validation";
import { env } from "../config/env";
import { logger } from "../lib/logger";
import { authenticateAd, fetchAdUserState, getAdConfig, resolveRole } from "./ad.service";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function stripDomain(value: string): string {
  const parts = value.split("\\");
  return parts[parts.length - 1] ?? value;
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

/**
 * Revalida periodicamente a sessão de um usuário do AD para refletir:
 * - desativação/remoção da conta;
 * - mudança de grupos → perfil;
 * - DN/nome atualizados.
 *
 * Se o AD estiver indisponível, mantém a sessão (fail-open) para não derrubar
 * todo o acesso por uma indisponibilidade externa; o evento fica no log.
 */
async function revalidateAdSessionUser(user: User): Promise<User | null> {
  const config = await getAdConfig();
  if (!config.enabled) return user;

  const ttlMs = env.AD_SESSION_REVALIDATE_MINUTES * 60_000;
  const lastSync = user.lastAdSyncAt?.getTime() ?? 0;
  if (ttlMs > 0 && Date.now() - lastSync < ttlMs) return user;

  try {
    const state = await fetchAdUserState(user.adUsername || user.email, config);

    if (!state.found || state.disabled) {
      const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
      const keepLastAdmin = user.role === "ADMIN" && user.active && activeAdmins <= 1;

      if (keepLastAdmin) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lastAdSyncAt: new Date() },
        });
        logger.warn(
          { userId: user.id, email: user.email },
          "Último administrador do AD desativado/removido; mantido ativo para evitar perda de acesso.",
        );
        return user;
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { active: false, lastAdSyncAt: new Date() },
      });
      await prisma.auditLog
        .create({
          data: {
            userId: user.id,
            userEmail: user.email,
            action: "AD_SESSION_DEACTIVATED",
            entity: "User",
            entityId: user.id,
            details: { reason: state.found ? "disabled_in_ad" : "not_found_in_ad" },
          },
        })
        .catch(() => undefined);
      logger.warn(
        { userId: user.id, email: user.email },
        "Sessão encerrada: usuário ausente ou desativado no Active Directory.",
      );
      return null;
    }

    const rules = await prisma.adGroupRule.findMany({
      orderBy: [{ priority: "desc" }, { groupName: "asc" }],
    });
    let role = resolveRole(state.groups, rules, config.defaultRole);

    if (user.role === "ADMIN" && role !== "ADMIN") {
      const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
      if (activeAdmins <= 1) role = "ADMIN";
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: state.displayName || user.name,
        role,
        adDn: state.dn || user.adDn,
        lastAdSyncAt: new Date(),
        active: true,
      },
    });

    if (role !== user.role) {
      await prisma.auditLog
        .create({
          data: {
            userId: user.id,
            userEmail: user.email,
            action: "AD_SESSION_ROLE_UPDATED",
            entity: "User",
            entityId: user.id,
            details: { from: user.role, to: role, groups: state.groups },
          },
        })
        .catch(() => undefined);
    }

    return updated;
  } catch (error) {
    // Evita tentar o AD a cada requisição durante uma indisponibilidade.
    await prisma.user
      .update({ where: { id: user.id }, data: { lastAdSyncAt: new Date() } })
      .catch(() => undefined);
    logger.warn(
      { err: error, userId: user.id, email: user.email },
      "Falha ao revalidar a sessão no Active Directory; sessão mantida.",
    );
    return user;
  }
}

export async function loadSessionUser(userId: string): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) return null;

  if (user.authSource === "AD") {
    const refreshed = await revalidateAdSessionUser(user);
    if (!refreshed) return null;
    return toSessionUser(refreshed);
  }

  return toSessionUser(user);
}

export async function login(
  req: Request,
  input: LoginInput,
  ip: string | undefined,
): Promise<SessionUser> {
  const rawLogin = input.email.trim();
  const email = normalizeEmail(rawLogin);
  const account = stripDomain(rawLogin);
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email },
        { adUsername: { equals: rawLogin, mode: "insensitive" } },
        { adUsername: { equals: account, mode: "insensitive" } },
      ],
    },
  });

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

  let passwordOk = false;
  let adRole: User["role"] | null = null;

  if (user.authSource === "AD") {
    try {
      const adResult = await authenticateAd(rawLogin, input.password, user.adUsername);
      passwordOk = true;
      adRole = adResult.role;

      if (adRole && adRole !== user.role) {
        const activeAdmins = await prisma.user.count({
          where: { role: "ADMIN", active: true },
        });
        const keepAdmin =
          user.role === "ADMIN" && user.active && activeAdmins <= 1 && adRole !== "ADMIN";
        if (!keepAdmin) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              role: adRole,
              adDn: adResult.dn ?? user.adDn,
              lastAdSyncAt: new Date(),
            },
          });
          user.role = adRole;
        }
      } else {
        await prisma.user.update({
          where: { id: user.id },
          data: { adDn: adResult.dn ?? user.adDn, lastAdSyncAt: new Date() },
        });
      }
    } catch (error) {
      if (error instanceof AppError && error.code === "INVALID_CREDENTIALS") {
        passwordOk = false;
      } else {
        throw error;
      }
    }
  } else {
    passwordOk = user.passwordHash
      ? await verifyPassword(input.password, user.passwordHash)
      : false;
  }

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

  if (user.authSource === "AD") {
    throw new AppError(
      "Sua senha é gerenciada pelo Active Directory. Altere-a na rede corporativa.",
      400,
      "AD_PASSWORD_MANAGED",
    );
  }

  if (!user.passwordHash) {
    throw new AppError("Esta conta não possui senha local definida.", 400, "NO_LOCAL_PASSWORD");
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
