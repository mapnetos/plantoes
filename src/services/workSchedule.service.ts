import { Prisma, type WorkSchedule } from "@prisma/client";
import {
  DEFAULT_SCHEDULE_DESCRIPTION,
  DEFAULT_SCHEDULE_NAME,
  REAL_SCHEDULE,
  WEEKDAY_KEYS,
  WEEKDAY_LABELS_SUN,
  type TimeInterval,
  type WeekdayIntervals,
  type WorkScheduleData,
} from "../config/schedules";
import { AppError } from "../lib/errors";
import { prisma } from "../lib/prisma";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function jsonValue(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

export interface ScheduleFormInput {
  name: string;
  description: string | null;
  weekdays: WeekdayIntervals;
  holidays: TimeInterval[];
  isDefault: boolean;
  active: boolean;
}

export interface ScheduleFormValues {
  name: string;
  description: string;
  isDefault: boolean;
  active: boolean;
  weekdays: Record<string, Array<{ start: string; end: string }>>;
  holidays: Array<{ start: string; end: string }>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function emptyWeekdays(): WeekdayIntervals {
  return Object.fromEntries(WEEKDAY_KEYS.map((key) => [key, [] as TimeInterval[]]));
}

export function normalizeIntervals(value: unknown): TimeInterval[] {
  if (!Array.isArray(value)) return [];

  const intervals: TimeInterval[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const start = text(record.start);
    const end = text(record.end);
    if (!start || !end) continue;
    if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) continue;
    if (start >= end) continue;
    intervals.push({ start, end });
  }

  return intervals.sort((a, b) => a.start.localeCompare(b.start));
}

export function normalizeScheduleData(value: unknown): WorkScheduleData {
  const record =
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const weekdays: WeekdayIntervals = emptyWeekdays();
  const rawWeekdays =
    typeof record.weekdays === "object" && record.weekdays !== null
      ? (record.weekdays as Record<string, unknown>)
      : {};

  for (const key of WEEKDAY_KEYS) {
    weekdays[key] = normalizeIntervals(rawWeekdays[key]);
  }

  return { weekdays, holidays: normalizeIntervals(record.holidays) };
}

export function scheduleData(schedule: WorkSchedule): WorkScheduleData {
  return normalizeScheduleData({ weekdays: schedule.weekdays, holidays: schedule.holidays });
}

/** Lê o formulário de escala (até 3 intervalos por dia) e valida os horários. */
export function parseScheduleForm(body: Record<string, unknown>): ScheduleFormInput {
  const name = text(body.name);
  if (name.length < 2 || name.length > 80) {
    throw new AppError(
      "Informe um nome de escala entre 2 e 80 caracteres.",
      422,
      "INVALID_SCHEDULE",
    );
  }

  const weekdays: WeekdayIntervals = emptyWeekdays();
  for (const key of WEEKDAY_KEYS) {
    for (let index = 0; index < 3; index += 1) {
      const start = text(body[`d${key}s${index}`]);
      const end = text(body[`d${key}e${index}`]);
      if (!start && !end) continue;
      if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) {
        throw new AppError(
          `Horário inválido em ${WEEKDAY_LABELS_SUN[Number(key)]}. Use HH:MM.`,
          422,
          "INVALID_SCHEDULE",
        );
      }
      if (start >= end) {
        throw new AppError(
          `O início deve ser anterior ao fim em ${WEEKDAY_LABELS_SUN[Number(key)]}.`,
          422,
          "INVALID_SCHEDULE",
        );
      }
      weekdays[key]?.push({ start, end });
    }
    weekdays[key]?.sort((a, b) => a.start.localeCompare(b.start));
  }

  const holidays: TimeInterval[] = [];
  for (let index = 0; index < 3; index += 1) {
    const start = text(body[`hs${index}`]);
    const end = text(body[`he${index}`]);
    if (!start && !end) continue;
    if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end) || start >= end) {
      throw new AppError(
        "Horário inválido para feriados. Informe início e fim no formato HH:MM.",
        422,
        "INVALID_SCHEDULE",
      );
    }
    holidays.push({ start, end });
  }
  holidays.sort((a, b) => a.start.localeCompare(b.start));

  const description = text(body.description);

  return {
    name,
    description: description || null,
    weekdays,
    holidays,
    isDefault: body.isDefault === "on" || body.isDefault === "true" || body.isDefault === true,
    active: body.active === "on" || body.active === "true" || body.active === true,
  };
}

export function formValuesFromSchedule(schedule?: WorkSchedule | null): ScheduleFormValues {
  const data = schedule ? scheduleData(schedule) : REAL_SCHEDULE;
  return {
    name: schedule?.name ?? "",
    description: schedule?.description ?? "",
    isDefault: schedule?.isDefault ?? false,
    active: schedule?.active ?? true,
    weekdays: Object.fromEntries(
      WEEKDAY_KEYS.map((key) => [
        key,
        (data.weekdays[key] ?? []).slice(0, 3).map((interval) => ({ ...interval })),
      ]),
    ),
    holidays: data.holidays.slice(0, 3).map((interval) => ({ ...interval })),
  };
}

export function formValuesFromBody(body: Record<string, unknown>): ScheduleFormValues {
  const weekdays: ScheduleFormValues["weekdays"] = {};
  for (const key of WEEKDAY_KEYS) {
    weekdays[key] = [];
    for (let index = 0; index < 3; index += 1) {
      const start = text(body[`d${key}s${index}`]);
      const end = text(body[`d${key}e${index}`]);
      if (!start && !end) continue;
      weekdays[key]?.push({ start, end });
    }
  }

  const holidays: Array<{ start: string; end: string }> = [];
  for (let index = 0; index < 3; index += 1) {
    const start = text(body[`hs${index}`]);
    const end = text(body[`he${index}`]);
    if (!start && !end) continue;
    holidays.push({ start, end });
  }

  return {
    name: text(body.name),
    description: text(body.description),
    isDefault: body.isDefault === "on" || body.isDefault === "true",
    active: body.active === "on" || body.active === "true" || body.active === true,
    weekdays,
    holidays,
  };
}

export async function listSchedules(): Promise<WorkSchedule[]> {
  return prisma.workSchedule.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function getScheduleById(id: string): Promise<WorkSchedule | null> {
  return prisma.workSchedule.findUnique({ where: { id } });
}

export async function getDefaultSchedule(): Promise<WorkSchedule | null> {
  const settings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: { defaultScheduleId: true },
  });

  if (settings?.defaultScheduleId) {
    const chosen = await prisma.workSchedule.findUnique({
      where: { id: settings.defaultScheduleId },
    });
    if (chosen?.active) return chosen;
  }

  return (
    (await prisma.workSchedule.findFirst({
      where: { isDefault: true, active: true },
      orderBy: { updatedAt: "desc" },
    })) ??
    (await prisma.workSchedule.findFirst({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    }))
  );
}

/** Cria a escala real padrão quando o banco ainda não possui nenhuma. */
export async function ensureDefaultSchedule(): Promise<WorkSchedule> {
  const existing = await getDefaultSchedule();
  if (existing) return existing;

  const created = await prisma.workSchedule.create({
    data: {
      name: DEFAULT_SCHEDULE_NAME,
      description: DEFAULT_SCHEDULE_DESCRIPTION,
      weekdays: jsonValue(REAL_SCHEDULE.weekdays),
      holidays: jsonValue(REAL_SCHEDULE.holidays),
      isDefault: true,
      active: true,
    },
  });

  await prisma.settings.updateMany({
    where: { id: 1, defaultScheduleId: null },
    data: { defaultScheduleId: created.id },
  });

  return created;
}

async function markAsDefault(id: string): Promise<void> {
  await prisma.$transaction([
    prisma.workSchedule.updateMany({
      where: { id: { not: id } },
      data: { isDefault: false },
    }),
    prisma.workSchedule.update({ where: { id }, data: { isDefault: true, active: true } }),
    prisma.settings.updateMany({ where: { id: 1 }, data: { defaultScheduleId: id } }),
  ]);
}

export async function createSchedule(input: ScheduleFormInput): Promise<WorkSchedule> {
  const created = await prisma.workSchedule.create({
    data: {
      name: input.name,
      description: input.description,
      weekdays: jsonValue(input.weekdays),
      holidays: jsonValue(input.holidays),
      isDefault: input.isDefault,
      active: input.active,
    },
  });

  if (input.isDefault) await markAsDefault(created.id);
  return created;
}

export async function updateSchedule(id: string, input: ScheduleFormInput): Promise<WorkSchedule> {
  const existing = await prisma.workSchedule.findUnique({ where: { id } });
  if (!existing) throw new AppError("Escala não encontrada.", 404, "SCHEDULE_NOT_FOUND");

  const updated = await prisma.workSchedule.update({
    where: { id },
    data: {
      name: input.name,
      description: input.description,
      weekdays: jsonValue(input.weekdays),
      holidays: jsonValue(input.holidays),
      isDefault: input.isDefault || existing.isDefault,
      active: input.active,
    },
  });

  if (input.isDefault) await markAsDefault(id);
  return updated;
}

export async function setDefaultSchedule(id: string): Promise<void> {
  const existing = await prisma.workSchedule.findUnique({ where: { id } });
  if (!existing) throw new AppError("Escala não encontrada.", 404, "SCHEDULE_NOT_FOUND");
  await markAsDefault(id);
}

export async function deleteSchedule(id: string): Promise<void> {
  const settings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: { defaultScheduleId: true },
  });
  if (settings?.defaultScheduleId === id) {
    throw new AppError(
      "Esta é a escala em uso. Defina outra escala como padrão antes de excluir.",
      409,
      "SCHEDULE_IN_USE",
    );
  }

  const existing = await prisma.workSchedule.findUnique({ where: { id } });
  if (!existing) throw new AppError("Escala não encontrada.", 404, "SCHEDULE_NOT_FOUND");
  if (existing.isDefault) {
    throw new AppError(
      "Defina outra escala como padrão antes de excluir esta.",
      409,
      "SCHEDULE_IN_USE",
    );
  }

  await prisma.workSchedule.delete({ where: { id } });
}

export function formatIntervals(intervals: TimeInterval[]): string {
  if (intervals.length === 0) return "Sem expediente";
  return intervals.map((interval) => `${interval.start}–${interval.end}`).join(", ");
}

export function intervalsForDate(
  data: WorkScheduleData,
  isoDate: string,
  isHoliday: boolean,
): TimeInterval[] {
  if (isHoliday) return data.holidays;
  const weekday = new Date(`${isoDate}T00:00:00.000Z`).getUTCDay();
  return data.weekdays[String(weekday)] ?? [];
}

export function dayHoursLabel(data: WorkScheduleData, isoDate: string, isHoliday: boolean): string {
  return formatIntervals(intervalsForDate(data, isoDate, isHoliday));
}

export function weekdayRows(data: WorkScheduleData) {
  return WEEKDAY_KEYS.map((key) => ({
    key,
    label: WEEKDAY_LABELS_SUN[Number(key)] ?? key,
    intervals: data.weekdays[key] ?? [],
    labelText: formatIntervals(data.weekdays[key] ?? []),
  }));
}
