import { rateLimit } from "express-rate-limit";
import type { Request, Response } from "express";
import { env } from "../config/env";
import { ensureCsrfToken } from "../lib/csrf";

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path === "/healthz",
  message: "Muitas requisições. Aguarde alguns minutos e tente novamente.",
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req: Request, res: Response) => {
    const csrfToken = ensureCsrfToken(req);
    res.status(429).render(
      "auth/login",
      {
        layout: "layouts/auth",
        title: "Entrar",
        appName: env.APP_NAME,
        companyName: env.COMPANY_NAME,
        csrfToken,
        error: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente.",
        values: { email: typeof req.body?.email === "string" ? req.body.email : "" },
        currentYear: new Date().getFullYear(),
      },
      (_error, html) => {
        if (html) res.send(html);
      },
    );
  },
});
