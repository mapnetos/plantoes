import { randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { env, isProduction } from "../config/env";
import { ensureCsrfToken, isValidCsrfToken } from "../lib/csrf";
import { AppError } from "../lib/errors";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** GETs públicos que não renderizam formulário nem precisam de sessão/CSRF. */
const PUBLIC_GET_PREFIXES = [
  "/publico/",
  "/branding/logo",
  "/healthz",
  "/.well-known/",
  "/robots.txt",
];

/**
 * "same-origin" evita que o Chrome envie "Origin: null" em POSTs de formulário
 * (comportamento observado com "no-referrer"), sem vazar caminhos para outros sites.
 */
export const REFERRER_POLICY = "same-origin";

/**
 * Gera um nonce por requisição para permitir apenas os scripts legítimos da aplicação.
 * Estilos inline são permitidos porque as cores dos técnicos são dinâmicas.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.locals.cspNonce = randomBytes(16).toString("base64");
  next();
}

export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        (_req, res) => `'nonce-${((res as unknown as Response).locals.cspNonce as string) ?? ""}'`,
      ],
      styleSrc: ["'self'", "'unsafe-inline'"],
      // URLs https são permitidas para logo externa; data: cobre o upload local.
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      ...(isProduction ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "same-origin" },
  referrerPolicy: { policy: REFERRER_POLICY },
  hsts: isProduction ? { maxAge: 15_552_000, includeSubDomains: true, preload: false } : false,
});

export function permissionsPolicy(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  );
  next();
}

/** Evita cache de páginas autenticadas e dados sensíveis. */
export function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
}

/**
 * Defesa em profundidade contra CSRF:
 * 1. valida Origin/Sec-Fetch-Site quando presentes;
 * 2. exige token sincronizador de sessão em métodos que alteram estado.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (!UNSAFE_METHODS.has(req.method)) {
    if (PUBLIC_GET_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
      // Não cria sessão anônima para a página pública/health/robots.
      res.locals.csrfToken = "";
      next();
      return;
    }

    const token = ensureCsrfToken(req);
    res.locals.csrfToken = token;
    next();
    return;
  }

  const origin = req.get("origin");
  const host = req.get("host");

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        next(new AppError("Origem da requisição não autorizada.", 403, "CSRF_ORIGIN"));
        return;
      }
    } catch {
      next(new AppError("Origem da requisição inválida.", 403, "CSRF_ORIGIN"));
      return;
    }
  }

  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) {
    next(new AppError("Requisição entre sites bloqueada.", 403, "CSRF_FETCH_SITE"));
    return;
  }

  if (!isValidCsrfToken(req)) {
    next(
      new AppError(
        "Sua sessão expirou ou o formulário é inválido. Recarregue a página e tente novamente.",
        403,
        "CSRF_INVALID",
      ),
    );
    return;
  }

  const token = ensureCsrfToken(req);
  res.locals.csrfToken = token;
  next();
}

export function securityTxt(_req: Request, res: Response): void {
  res
    .type("text/plain")
    .send(
      [
        `Contact: mailto:seguranca@${new URL(env.APP_URL).hostname}`,
        "Preferred-Languages: pt-BR, en",
        "Canonical: /.well-known/security.txt",
        "",
      ].join("\n"),
    );
}
