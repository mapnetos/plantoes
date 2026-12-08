import type { Employee, Settings } from "@prisma/client";
import { env } from "../config/env";
import { AppError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { startOfWeekISO, todayISO, toISODate } from "../lib/dates";
import type { SettingsInput } from "../lib/validation";
import { validateRotation, type RotationEmployee } from "./rotation.service";

export type SettingsWithAnchor = Settings & { anchorEmployee: Employee };

interface BrandingCache {
  companyName: string;
  expiresAt: number;
}

let brandingCache: BrandingCache | null = null;

export function invalidateBrandingCache(): void {
  brandingCache = null;
}

/**
 * Nome da empresa para o layout. Cache curto para evitar uma consulta por página.
 */
export async function getBranding(): Promise<{ companyName: string }> {
  const now = Date.now();
  if (brandingCache && brandingCache.expiresAt > now) {
    return { companyName: brandingCache.companyName };
  }

  const settings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: { companyName: true },
  });

  const companyName = settings?.companyName ?? env.COMPANY_NAME;
  brandingCache = { companyName, expiresAt: now + 60_000 };
  return { companyName };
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

  return prisma.settings.create({
    data: {
      id: 1,
      companyName: env.COMPANY_NAME,
      anchorDate: new Date(`${startOfWeekISO(todayISO())}T00:00:00.000Z`),
      anchorEmployeeId: firstEmployee.id,
      handoffTime: "12:00",
      avoidSameSector: true,
    },
    include: { anchorEmployee: true },
  });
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

  const saved = await prisma.settings.upsert({
    where: { id: 1 },
    update: {
      companyName: input.companyName,
      anchorDate: new Date(`${input.anchorDate}T00:00:00.000Z`),
      anchorEmployeeId: input.anchorEmployeeId,
      handoffTime: input.handoffTime,
      avoidSameSector: input.avoidSameSector,
    },
    create: {
      id: 1,
      companyName: input.companyName,
      anchorDate: new Date(`${input.anchorDate}T00:00:00.000Z`),
      anchorEmployeeId: input.anchorEmployeeId,
      handoffTime: input.handoffTime,
      avoidSameSector: input.avoidSameSector,
    },
    include: { anchorEmployee: true },
  });

  invalidateBrandingCache();
  return saved;
}
