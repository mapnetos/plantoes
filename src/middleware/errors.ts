import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env, isProduction } from "../config/env";
import { MONTH_LABELS, ROLE_LABELS } from "../config/constants";
import { APP_VERSION } from "../config/version";
import { AppError, NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { todayISO } from "../lib/dates";
import { formatZodErrors } from "../lib/validation";

interface HttpError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
  code?: string;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`A página ${req.path} não foi encontrada.`));
}

function normalizeError(error: unknown): {
  status: number;
  message: string;
  code?: string;
  fieldErrors?: Record<string, string>;
  stack?: string;
} {
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      message: error.message,
      code: error.code,
      fieldErrors:
        "fieldErrors" in error
          ? (error.fieldErrors as Record<string, string> | undefined)
          : undefined,
      stack: error.stack,
    };
  }

  if (error instanceof ZodError) {
    return {
      status: 422,
      message: "Revise os campos destacados.",
      code: "VALIDATION_ERROR",
      fieldErrors: formatZodErrors(error),
      stack: error.stack,
    };
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return {
        status: 409,
        message: "Já existe um registro com estes dados. Verifique e-mails e posições do rodízio.",
        code: "DUPLICATE",
      };
    }
    if (error.code === "P2025") {
      return {
        status: 404,
        message: "O registro informado não foi encontrado.",
        code: "NOT_FOUND",
      };
    }
    if (error.code === "P2003") {
      return {
        status: 409,
        message: "Este registro está em uso e não pode ser removido.",
        code: "IN_USE",
      };
    }
  }

  const httpError = error as HttpError;
  if (httpError?.type === "entity.too.large") {
    return {
      status: 413,
      message: "A requisição enviada é muito grande.",
      code: "PAYLOAD_TOO_LARGE",
    };
  }

  if (httpError?.status === 400 && httpError?.type === "entity.parse.failed") {
    return {
      status: 400,
      message: "Formato de requisição inválido.",
      code: "BAD_REQUEST",
    };
  }

  return {
    status: httpError?.statusCode ?? httpError?.status ?? 500,
    message: "Ocorreu um erro inesperado. Tente novamente em instantes.",
    code: "INTERNAL_ERROR",
    stack: error instanceof Error ? error.stack : undefined,
  };
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const normalized = normalizeError(error);

  if (normalized.status >= 500) {
    logger.error(
      {
        err: error,
        method: req.method,
        path: req.originalUrl,
        ip: req.ip,
        userId: req.session?.userId,
      },
      "Erro não tratado",
    );
  } else {
    logger.warn(
      {
        code: normalized.code,
        method: req.method,
        path: req.originalUrl,
        ip: req.ip,
        userId: req.session?.userId,
      },
      normalized.message,
    );
  }

  const isHtml = Boolean(req.accepts("html"));
  if (!isHtml) {
    res.status(normalized.status).json({
      error: {
        code: normalized.code ?? "ERROR",
        message: normalized.message,
        fields: normalized.fieldErrors,
      },
    });
    return;
  }

  const safeMessage =
    normalized.status >= 500 && isProduction
      ? "Ocorreu um erro interno. A equipe foi notificada."
      : normalized.message;

  const isAuthenticated = Boolean(req.currentUser ?? res.locals.currentUser);

  res.status(normalized.status).render("errors/error", {
    layout: isAuthenticated ? "layout" : "layouts/auth",
    title: `Erro ${normalized.status}`,
    status: normalized.status,
    message: safeMessage,
    code: normalized.code ?? "ERROR",
    fieldErrors: normalized.fieldErrors,
    stack: isProduction ? undefined : normalized.stack,
    appName: res.locals.appName ?? env.APP_NAME,
    companyName: res.locals.companyName ?? env.COMPANY_NAME,
    appVersion: res.locals.appVersion ?? APP_VERSION,
    currentYear: res.locals.currentYear ?? new Date().getFullYear(),
    currentPath: res.locals.currentPath ?? req.path,
    todayISO: todayISO(),
    roleLabels: ROLE_LABELS,
    monthLabels: MONTH_LABELS,
    currentUser: res.locals.currentUser,
    csrfToken: res.locals.csrfToken ?? req.session?.csrfToken ?? "",
    flash: null,
  });
}
