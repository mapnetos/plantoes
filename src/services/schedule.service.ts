import type { Assignment, Employee } from "@prisma/client";
import { AppError, NotFoundError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import {
  addWeeksISO,
  currentAssignmentWeekISO,
  getWeeksOfYear,
  isMondayISO,
  parseISODate,
  startOfWeekISO,
  toISODate,
} from "../lib/dates";
import {
  employeeForWeek,
  findSectorConflicts,
  neighborWeekStarts,
  type RotationEmployee,
} from "./rotation.service";
import {
  ensureSettings,
  getRotationEmployees,
  getSettingsOrNull,
  settingsToRotationSettings,
} from "./settings.service";

export type AssignmentWithEmployee = Assignment & { employee: Employee };

function mondayDate(weekStartISO: string): Date {
  return parseISODate(startOfWeekISO(weekStartISO));
}

/**
 * Garante que todas as semanas do intervalo tenham uma atribuição persistida.
 * Atribuições manuais nunca são sobrescritas.
 */
export async function ensureRange(startISO: string, endISO: string): Promise<void> {
  const settings = await ensureSettings();
  if (!settings) return;

  const rotation = await getRotationEmployees();
  const activeRotation = rotation.filter((employee) => employee.active);
  if (activeRotation.length === 0) return;

  const firstWeek = startOfWeekISO(startISO);
  const lastWeek = startOfWeekISO(endISO);
  const weeks: string[] = [];

  for (let week = firstWeek; week <= lastWeek; week = addWeeksISO(week, 1)) {
    weeks.push(week);
    if (weeks.length > 500) break; // proteção contra intervalos absurdos
  }

  if (weeks.length === 0) return;

  const existing = await prisma.assignment.findMany({
    where: { weekStart: { in: weeks.map((week) => parseISODate(week)) } },
    select: { weekStart: true },
  });
  const existingKeys = new Set(existing.map((assignment) => toISODate(assignment.weekStart)));
  const missing = weeks.filter((week) => !existingKeys.has(week));

  if (missing.length === 0) return;

  const rotationSettings = settingsToRotationSettings(settings);
  const data = missing.map((weekStart) => {
    const employee = employeeForWeek(weekStart, activeRotation, rotationSettings);
    return {
      weekStart: parseISODate(weekStart),
      employeeId: employee.id,
      source: "ROTATION" as const,
    };
  });

  await prisma.assignment.createMany({ data, skipDuplicates: true });
}

export async function ensureYear(year: number): Promise<void> {
  const weeks = getWeeksOfYear(year);
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  if (!first || !last) return;
  await ensureRange(first, last);
}

export async function getRange(
  startISO: string,
  endISO: string,
): Promise<AssignmentWithEmployee[]> {
  await ensureRange(startISO, endISO);

  return prisma.assignment.findMany({
    where: {
      weekStart: {
        gte: mondayDate(startISO),
        lte: mondayDate(endISO),
      },
    },
    include: { employee: true },
    orderBy: { weekStart: "asc" },
  });
}

export async function getAssignmentMap(
  startISO: string,
  endISO: string,
): Promise<Map<string, AssignmentWithEmployee>> {
  const assignments = await getRange(startISO, endISO);
  return new Map(assignments.map((assignment) => [toISODate(assignment.weekStart), assignment]));
}

export async function getAssignmentForWeek(weekStartISO: string): Promise<AssignmentWithEmployee> {
  const weekStart = startOfWeekISO(weekStartISO);
  await ensureRange(weekStart, weekStart);

  const assignment = await prisma.assignment.findUnique({
    where: { weekStart: parseISODate(weekStart) },
    include: { employee: true },
  });

  if (!assignment) {
    throw new NotFoundError(
      "Não foi possível determinar o plantão desta semana. Verifique a configuração da escala.",
    );
  }

  return assignment;
}

export async function getAssignmentForDate(isoDate: string): Promise<AssignmentWithEmployee> {
  return getAssignmentForWeek(startOfWeekISO(isoDate));
}

export async function setManualAssignment(
  weekStartISO: string,
  employeeId: string,
  notes: string | undefined,
  updatedByEmail: string,
): Promise<AssignmentWithEmployee> {
  if (!isMondayISO(weekStartISO)) {
    throw new AppError("A semana deve começar em uma segunda-feira.", 400, "INVALID_WEEK");
  }

  const settings = await ensureSettings();
  if (!settings) {
    throw new AppError(
      "Configure ao menos um técnico ativo antes de ajustar a escala.",
      409,
      "NO_SETTINGS",
    );
  }

  const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
  if (!employee || !employee.active) {
    throw new AppError("Selecione um técnico ativo.", 400, "INVALID_EMPLOYEE");
  }

  const { previous, next } = neighborWeekStarts(weekStartISO);
  await ensureRange(previous, next);

  if (settings.avoidSameSector) {
    const neighborAssignments = await prisma.assignment.findMany({
      where: {
        weekStart: {
          in: [parseISODate(previous), parseISODate(next)],
        },
      },
      include: { employee: true },
    });

    const previousAssignment = neighborAssignments.find(
      (assignment) => toISODate(assignment.weekStart) === previous,
    );
    const nextAssignment = neighborAssignments.find(
      (assignment) => toISODate(assignment.weekStart) === next,
    );

    const conflicts = findSectorConflicts(employee, {
      previousEmployee: previousAssignment?.employee ?? null,
      nextEmployee: nextAssignment?.employee ?? null,
    });

    if (conflicts.length > 0) {
      throw new AppError(
        `Ajuste bloqueado pela regra de alternância de setores. ${conflicts.join(" ")}`,
        409,
        "SECTOR_CONFLICT",
      );
    }
  }

  return prisma.assignment.upsert({
    where: { weekStart: parseISODate(weekStartISO) },
    update: {
      employeeId,
      source: "MANUAL",
      notes: notes ?? null,
      updatedByEmail,
    },
    create: {
      weekStart: parseISODate(weekStartISO),
      employeeId,
      source: "MANUAL",
      notes: notes ?? null,
      createdByEmail: updatedByEmail,
      updatedByEmail,
    },
    include: { employee: true },
  });
}

/**
 * Remove o ajuste manual e recria a semana pelo rodízio padrão.
 */
export async function clearManualAssignment(weekStartISO: string): Promise<void> {
  const weekStart = startOfWeekISO(weekStartISO);
  await prisma.assignment.deleteMany({ where: { weekStart: parseISODate(weekStart) } });
  await ensureRange(weekStart, weekStart);
}

export async function clearManualYear(year: number): Promise<number> {
  const weeks = getWeeksOfYear(year);
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  if (!first || !last) return 0;

  const result = await prisma.assignment.deleteMany({
    where: {
      source: "MANUAL",
      weekStart: {
        gte: parseISODate(first),
        lte: parseISODate(last),
      },
    },
  });

  await ensureYear(year);
  return result.count;
}

export async function resetYear(year: number): Promise<void> {
  const weeks = getWeeksOfYear(year);
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  if (!first || !last) return;

  await prisma.assignment.deleteMany({
    where: {
      weekStart: {
        gte: parseISODate(first),
        lte: parseISODate(last),
      },
    },
  });

  await ensureYear(year);
}

/**
 * Remove atribuições automáticas futuras para que sejam recalculadas com a nova
 * configuração. Ajustes manuais são preservados.
 */
export async function regenerateFutureRotation(fromISO: string): Promise<void> {
  const fromWeek = startOfWeekISO(fromISO);
  await prisma.assignment.deleteMany({
    where: {
      source: "ROTATION",
      weekStart: { gte: parseISODate(fromWeek) },
    },
  });
}

export interface ScheduleOverview {
  current: AssignmentWithEmployee | null;
  upcoming: AssignmentWithEmployee[];
  handoffTime: string;
}

export async function getScheduleOverview(): Promise<ScheduleOverview> {
  const settings = await getSettingsOrNull();
  const currentWeek = currentAssignmentWeekISO(
    settings?.handoffWeekday ?? 1,
    settings?.handoffTime ?? "10:00",
  );
  const lastWeek = addWeeksISO(currentWeek, 4);

  if (!settings) {
    return { current: null, upcoming: [], handoffTime: "10:00" };
  }

  const assignments = await getRange(currentWeek, lastWeek);
  const [current, ...upcoming] = assignments;

  return {
    current: current ?? null,
    upcoming,
    handoffTime: settings.handoffTime,
  };
}

export async function getWeekCountByEmployee(year: number): Promise<Map<string, number>> {
  await ensureYear(year);
  const weeks = getWeeksOfYear(year);
  const first = weeks[0];
  const last = weeks[weeks.length - 1];
  if (!first || !last) return new Map();

  const grouped = await prisma.assignment.groupBy({
    by: ["employeeId"],
    where: {
      weekStart: {
        gte: parseISODate(first),
        lte: parseISODate(last),
      },
    },
    _count: { _all: true },
  });

  return new Map(grouped.map((row) => [row.employeeId, row._count._all]));
}

export function asRotationEmployee(employee: Employee): RotationEmployee {
  return {
    id: employee.id,
    name: employee.name,
    shortName: employee.shortName,
    sector: employee.sector,
    color: employee.color,
    rotationOrder: employee.rotationOrder,
    active: employee.active,
  };
}
