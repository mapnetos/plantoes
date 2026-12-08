import type { Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import { formatZodErrors, loginSchema, passwordChangeSchema } from "../lib/validation";
import { changeOwnPassword, login, logout } from "../services/auth.service";
import { getBranding } from "../services/settings.service";
import { safeReturnTo } from "./helpers";

async function authLocals() {
  try {
    const branding = await getBranding();
    return { companyName: branding.companyName };
  } catch {
    return { companyName: env.COMPANY_NAME };
  }
}

function renderLogin(
  req: Request,
  res: Response,
  options: {
    status?: number;
    error?: string;
    fieldErrors?: Record<string, string>;
    values?: { email?: string };
  } = {},
): void {
  res.status(options.status ?? 200).render("auth/login", {
    layout: "layouts/auth",
    title: "Entrar",
    csrfToken: res.locals.csrfToken,
    error: options.error ?? null,
    fieldErrors: options.fieldErrors ?? {},
    values: options.values ?? { email: "" },
    appName: env.APP_NAME,
    companyName: res.locals.companyName ?? env.COMPANY_NAME,
    currentYear: new Date().getFullYear(),
  });
}

export async function showLogin(req: Request, res: Response): Promise<void> {
  if (req.currentUser) {
    res.redirect("/dashboard");
    return;
  }

  const branding = await authLocals();
  res.locals.companyName = branding.companyName;
  renderLogin(req, res, { values: { email: "" } });
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    renderLogin(req, res, {
      status: 422,
      error: "Informe e-mail e senha válidos.",
      fieldErrors: formatZodErrors(parsed.error),
      values: { email: typeof req.body?.email === "string" ? req.body.email : "" },
    });
    return;
  }

  try {
    await login(req, parsed.data, req.ip);
    const redirectTo = safeReturnTo(req.session.returnTo, "/dashboard");
    delete req.session.returnTo;
    res.redirect(redirectTo);
  } catch (error) {
    if (error instanceof AppError) {
      const status = error.statusCode;
      renderLogin(req, res, {
        status,
        error: error.message,
        values: { email: parsed.data.email },
      });
      return;
    }
    throw error;
  }
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  await logout(req);
  res.redirect("/login");
}

export async function showChangePassword(req: Request, res: Response): Promise<void> {
  res.render("account/password", {
    title: "Alterar senha",
    fieldErrors: {},
    values: {},
    forced: Boolean(req.currentUser?.mustChangePassword),
  });
}

export async function changePasswordHandler(req: Request, res: Response): Promise<void> {
  if (!req.currentUser) {
    res.redirect("/login");
    return;
  }

  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).render("account/password", {
      title: "Alterar senha",
      fieldErrors: formatZodErrors(parsed.error),
      values: {},
      forced: Boolean(req.currentUser.mustChangePassword),
    });
    return;
  }

  try {
    await changeOwnPassword(
      req,
      req.currentUser.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
    setFlash(req, "success", "Senha alterada com sucesso.");
    res.redirect("/dashboard");
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).render("account/password", {
        title: "Alterar senha",
        fieldErrors: { currentPassword: error.message },
        values: {},
        forced: Boolean(req.currentUser.mustChangePassword),
      });
      return;
    }
    throw error;
  }
}
