import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { BRAND_PRESETS, DEFAULT_BRAND, MONTH_LABELS, ROLE_LABELS } from "../config/constants";
import { WEEKDAY_LABELS_SUN, WEEKDAY_SHORT_SUN } from "../config/schedules";
import { brandingPalette, contrastColor } from "../lib/colors";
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
import { getBranding, handoffLabel, type Branding } from "../services/settings.service";

function fallbackBranding(): Branding {
  return {
    companyName: env.COMPANY_NAME,
    logoUrl: null,
    primaryColor: DEFAULT_BRAND.primary,
    accentColor: DEFAULT_BRAND.accent,
    sidebarColor: DEFAULT_BRAND.sidebar,
    themePreset: DEFAULT_BRAND.id,
    handoffWeekday: 1,
    handoffTime: "10:00",
    handoffLabel: handoffLabel(1, "10:00"),
  };
}

export async function attachCommonLocals(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  let branding = fallbackBranding();

  try {
    branding = await getBranding();
  } catch {
    // Banco indisponível ou configuração ausente: usa o fallback do ambiente.
    // Isso mantém /healthz e a página de erro funcionando.
  }

  res.locals.appName = env.APP_NAME;
  res.locals.companyName = branding.companyName;
  res.locals.branding = branding;
  res.locals.brandingPalette = brandingPalette(branding);
  res.locals.brandPresets = BRAND_PRESETS;
  res.locals.currentYear = new Date().getFullYear();
  res.locals.todayISO = todayISO();
  res.locals.currentPath = req.path;
  res.locals.flash = consumeFlash(req);
  res.locals.roleLabels = ROLE_LABELS;
  res.locals.monthLabels = MONTH_LABELS;
  res.locals.weekdayLabels = WEEKDAY_LABELS_SUN;
  res.locals.weekdayShort = WEEKDAY_SHORT_SUN;
  res.locals.appUrl = env.APP_URL;
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  res.locals.publicBaseUrl = `${forwardedProto || req.protocol}://${forwardedHost || req.get("host") || new URL(env.APP_URL).host}`;
  res.locals.year = new Date().getFullYear();
  res.locals.appVersion = APP_VERSION;
  res.locals.handoffLabel = handoffLabel;

  res.locals.formatDateBR = formatDateBR;
  res.locals.formatDateLongBR = formatDateLongBR;
  res.locals.formatDateTimeBR = formatDateTimeBR;
  res.locals.formatTimeBR = formatTimeBR;
  res.locals.formatWeekdayBR = formatWeekdayBR;
  res.locals.monthLabel = monthLabel;
  res.locals.weekRangeLabel = weekRangeLabel;
  res.locals.weekRangeShort = weekRangeShort;
  res.locals.contrastColor = contrastColor;
  res.locals.brandingPaletteFor = brandingPalette;

  next();
}
