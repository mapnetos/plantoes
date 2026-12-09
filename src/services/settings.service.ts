import type { Employee, Settings } from "@prisma/client";
import { DEFAULT_BRAND } from "../config/constants";
import { WEEKDAY_LABELS_SUN } from "../config/schedules";
import { env } from "../config/env";
import { normalizeHex } from "../lib/colors";
import { AppError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { startOfWeekISO, todayISO, toISODate } from "../lib/dates";
import { generatePublicToken } from "../lib/tokens";
import { parseLogoDataUri } from "../lib/uploads";
import type { SettingsInput } from "../lib/validation";
import { validateRotation, type RotationEmployee } from "./rotation.service";
import { ensureDefaultSchedule, getDefaultSchedule } from "./workSchedule.service";

export type SettingsWithAnchor = Settings & { anchorEmployee: Employee };

export interface Branding {
  companyName: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
  themePreset: string;
  handoffWeekday: number;
  handoffTime: string;
  handoffLabel: string;
}

interface BrandingCache {
  branding: Branding;
  expiresAt: number;
}

let brandingCache: BrandingCache | null = null;

export function invalidateBrandingCache(): void {
  brandingCache = null;
}

export function handoffLabel(weekday: number, time: string): string {
  const label = WEEKDAY_LABELS_SUN[weekday] ?? "Domingo";
  return `${label} às ${time}`;
}

/**
 * Branding do layout (nome, logo, cores e horário de troca). Cache curto para
 * evitar uma consulta por página.
 */
export async function getBranding(): Promise<Branding> {
  const now = Date.now();
  if (brandingCache && brandingCache.expiresAt > now) {
    return brandingCache.branding;
  }

  const settings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: {
      companyName: true,
      logoMime: true,
      logoUrl: true,
      primaryColor: true,
      accentColor: true,
      sidebarColor: true,
      themePreset: true,
      handoffWeekday: true,
      handoffTime: true,
      updatedAt: true,
    },
  });

  const logoUrl = settings?.logoMime
    ? `/branding/logo?v=${settings.updatedAt.getTime()}`
    : settings?.logoUrl || null;

  const branding: Branding = {
    companyName: settings?.companyName ?? env.COMPANY_NAME,
    logoUrl,
    primaryColor: normalizeHex(settings?.primaryColor ?? DEFAULT_BRAND.primary),
    accentColor: normalizeHex(settings?.accentColor ?? DEFAULT_BRAND.accent, DEFAULT_BRAND.accent),
    sidebarColor: normalizeHex(
      settings?.sidebarColor ?? DEFAULT_BRAND.sidebar,
      DEFAULT_BRAND.sidebar,
    ),
    themePreset: settings?.themePreset ?? DEFAULT_BRAND.id,
    handoffWeekday: settings?.handoffWeekday ?? 1,
    handoffTime: settings?.handoffTime ?? "10:00",
    handoffLabel: handoffLabel(settings?.handoffWeekday ?? 1, settings?.handoffTime ?? "10:00"),
  };

  brandingCache = { branding, expiresAt: now + 60_000 };
  return branding;
}

export async function getSettingsOrNull(): Promise<SettingsWithAnchor | null> {
  return prisma.settings.findUnique({
    where: { id: 1 },
    include: { anchorEmployee: true },
  });
}

/**
 * Garante a existência da configuração única. Se ainda não existe, usa o primeiro
 * técnico ativo como âncora e a segunda-feira da semana atual.
 */
export async function ensureSettings(): Promise<SettingsWithAnchor | null> {
  const existing = await getSettingsOrNull();
  if (existing) return existing;

  const firstEmployee = await prisma.employee.findFirst({
    where: { active: true },
    orderBy: { rotationOrder: "asc" },
  });

  if (!firstEmployee) return null;

  const created = await prisma.settings.create({
    data: {
      id: 1,
      companyName: env.COMPANY_NAME,
      anchorDate: new Date(`${startOfWeekISO(todayISO())}T00:00:00.000Z`),
      anchorEmployeeId: firstEmployee.id,
      handoffTime: "10:00",
      handoffWeekday: 1,
      avoidSameSector: true,
    },
    include: { anchorEmployee: true },
  });

  await ensureDefaultSchedule();
  invalidateBrandingCache();
  return created;
}

export function settingsToRotationSettings(settings: SettingsWithAnchor) {
  return {
    anchorDate: toISODate(settings.anchorDate),
    anchorEmployeeId: settings.anchorEmployeeId,
    avoidSameSector: settings.avoidSameSector,
  };
}

export async function getRotationEmployees(): Promise<RotationEmployee[]> {
  const employees = await prisma.employee.findMany({
    orderBy: { rotationOrder: "asc" },
  });
  return employees.map((employee) => ({
    id: employee.id,
    name: employee.name,
    shortName: employee.shortName,
    sector: employee.sector,
    color: employee.color,
    rotationOrder: employee.rotationOrder,
    active: employee.active,
  }));
}

export async function assertRotationIsValid(): Promise<void> {
  const settings = await getSettingsOrNull();
  if (!settings) return;

  const employees = await getRotationEmployees();
  const validation = validateRotation(employees, settings.avoidSameSector);
  if (!validation.ok) {
    throw new AppError(validation.errors.join(" "), 409, "ROTATION_INVALID");
  }
}

export async function saveSettings(input: SettingsInput): Promise<SettingsWithAnchor> {
  const anchorEmployee = await prisma.employee.findUnique({
    where: { id: input.anchorEmployeeId },
  });

  if (!anchorEmployee || !anchorEmployee.active) {
    throw new AppError("Selecione um técnico ativo como âncora do rodízio.", 400, "INVALID_ANCHOR");
  }

  const employees = await getRotationEmployees();
  const validation = validateRotation(employees, input.avoidSameSector);
  if (!validation.ok) {
    throw new AppError(validation.errors.join(" "), 409, "ROTATION_INVALID");
  }

  const existing = await prisma.settings.findUnique({
    where: { id: 1 },
    select: {
      logoData: true,
      logoMime: true,
      logoUrl: true,
      defaultScheduleId: true,
      publicCalendarToken: true,
    },
  });

  let logoData = existing?.logoData ?? null;
  let logoMime = existing?.logoMime ?? null;
  let logoUrl = existing?.logoUrl ?? null;

  if (input.removeLogo) {
    logoData = null;
    logoMime = null;
    logoUrl = null;
  } else if (input.logoData) {
    const parsed = parseLogoDataUri(input.logoData);
    logoData = parsed.base64;
    logoMime = parsed.mime;
    logoUrl = null;
  } else if (input.logoUrl) {
    logoData = null;
    logoMime = null;
    logoUrl = input.logoUrl;
  }

  const defaultSchedule = existing?.defaultScheduleId ? null : await getDefaultSchedule();
  const publicCalendarToken =
    existing?.publicCalendarToken ?? (input.publicCalendarEnabled ? generatePublicToken() : null);

  const saved = await prisma.settings.upsert({
    where: { id: 1 },
    update: {
      companyName: input.companyName,
      logoData,
      logoMime,
      logoUrl,
      primaryColor: input.primaryColor,
      accentColor: input.accentColor,
      sidebarColor: input.sidebarColor,
      themePreset: input.themePreset,
      anchorDate: new Date(`${input.anchorDate}T00:00:00.000Z`),
      anchorEmployeeId: input.anchorEmployeeId,
      handoffTime: input.handoffTime,
      handoffWeekday: input.handoffWeekday,
      avoidSameSector: input.avoidSameSector,
      defaultScheduleId: existing?.defaultScheduleId ?? defaultSchedule?.id ?? null,
      publicCalendarEnabled: input.publicCalendarEnabled,
      publicCalendarToken,
    },
    create: {
      id: 1,
      companyName: input.companyName,
      logoData,
      logoMime,
      logoUrl,
      primaryColor: input.primaryColor,
      accentColor: input.accentColor,
      sidebarColor: input.sidebarColor,
      themePreset: input.themePreset,
      anchorDate: new Date(`${input.anchorDate}T00:00:00.000Z`),
      anchorEmployeeId: input.anchorEmployeeId,
      handoffTime: input.handoffTime,
      handoffWeekday: input.handoffWeekday,
      avoidSameSector: input.avoidSameSector,
      defaultScheduleId: defaultSchedule?.id ?? null,
      publicCalendarEnabled: input.publicCalendarEnabled,
      publicCalendarToken,
    },
    include: { anchorEmployee: true },
  });

  invalidateBrandingCache();
  return saved;
}

export async function getLogo(): Promise<{ mime: string; base64: string } | null> {
  const settings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: { logoData: true, logoMime: true },
  });
  if (!settings?.logoData || !settings.logoMime) return null;
  return { mime: settings.logoMime, base64: settings.logoData };
}
