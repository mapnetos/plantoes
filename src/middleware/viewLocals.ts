import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { MONTH_LABELS, ROLE_LABELS } from "../config/constants";
import { consumeFlash } from "../lib/flash";
import {
  formatDateBR,
  formatDateLongBR,
  formatDateTimeBR,
  formatTimeBR,
  formatWeekdayBR,
  monthLabel,
  todayISO,
  weekRangeLabel,
  weekRangeShort,
} from "../lib/dates";
import { APP_VERSION } from "../config/version";
import { getBranding } from "../services/settings.service";

/** Texto legível (claro/escuro) para uma cor hexadecimal de fundo. */
function contrastColor(hex: string): string {
  const normalized = hex.replace("#", "");
  if (normalized.length !== 6) return "#ffffff";
  const r = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const g = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const b = Number.parseInt(normalized.slice(4, 6), 16) / 255;

  const linear = (channel: number) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.45 ? "#0b1f2a" : "#ffffff";
}

export async function attachCommonLocals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  let companyName = env.COMPANY_NAME;

  try {
    const branding = await getBranding();
    companyName = branding.companyName;
  } catch {
    // Banco indisponível ou configuração ausente: usa o fallback do ambiente.
    // Isso mantém /healthz e a página de erro funcionando.
  }

  res.locals.appName = env.APP_NAME;
  res.locals.companyName = companyName;
  res.locals.currentYear = new Date().getFullYear();
  res.locals.todayISO = todayISO();
  res.locals.currentPath = req.path;
  res.locals.flash = consumeFlash(req);
  res.locals.roleLabels = ROLE_LABELS;
  res.locals.monthLabels = MONTH_LABELS;
  res.locals.appUrl = env.APP_URL;
  res.locals.year = new Date().getFullYear();
  res.locals.appVersion = APP_VERSION;

  res.locals.formatDateBR = formatDateBR;
  res.locals.formatDateLongBR = formatDateLongBR;
  res.locals.formatDateTimeBR = formatDateTimeBR;
  res.locals.formatTimeBR = formatTimeBR;
  res.locals.formatWeekdayBR = formatWeekdayBR;
  res.locals.monthLabel = monthLabel;
  res.locals.weekRangeLabel = weekRangeLabel;
  res.locals.weekRangeShort = weekRangeShort;
  res.locals.contrastColor = contrastColor;

  next();
}
