import type { Holiday } from "@prisma/client";
import { AppError } from "../lib/errors";
import { formatDateBR, isValidISODate, parseISODate, toISODate } from "../lib/dates";
import { prisma } from "../lib/prisma";

export interface HolidayRow {
  date: string;
  name: string;
  type: string;
}

export interface HolidayImportResult {
  created: number;
  updated: number;
  total: number;
  warnings: string[];
}

export interface HolidayMapItem {
  name: string;
  type: string;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (char === delimiter && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }

  cells.push(current.trim());
  return cells;
}

function normalizeDate(value: string): string | null {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return isValidISODate(trimmed) ? trimmed : null;
  }

  const brazilian = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (brazilian) {
    const day = String(Number(brazilian[1])).padStart(2, "0");
    const month = String(Number(brazilian[2])).padStart(2, "0");
    const iso = `${brazilian[3]}-${month}-${day}`;
    return isValidISODate(iso) ? iso : null;
  }

  return null;
}

/**
 * Interpreta o CSV/colagem no formato:
 * data,dia_semana,feriado,tipo
 * 01/01/2026,quinta-feira,Confraternização Universal,Nacional
 */
export function parseHolidayCsv(content: string): { rows: HolidayRow[]; warnings: string[] } {
  const lines = content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const rows: HolidayRow[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const delimiter = line.includes(";") ? ";" : ",";
    const cells = splitCsvLine(line, delimiter);
    const first = (cells[0] ?? "").toLowerCase();
    const second = (cells[1] ?? "").toLowerCase();
    if (first === "data" || (first.includes("data") && second.includes("dia"))) {
      continue;
    }

    const date = normalizeDate(cells[0] ?? "");
    if (!date) {
      warnings.push(`Linha ignorada (data inválida): ${line}`);
      continue;
    }

    const name = (cells[2] ?? cells[1] ?? "").trim();
    if (!name) {
      warnings.push(`Linha ignorada (feriado sem nome): ${line}`);
      continue;
    }

    const type = (cells[3] ?? "Nacional").trim() || "Nacional";
    const key = date;
    if (seen.has(key)) {
      warnings.push(
        `Data duplicada no conteúdo; prevaleceu a última ocorrência: ${formatDateBR(date)}`,
      );
      const index = rows.findIndex((row) => row.date === key);
      if (index >= 0) rows.splice(index, 1);
    }

    seen.add(key);
    rows.push({ date, name, type });
  }

  return { rows, warnings };
}

export async function listHolidays(year: number): Promise<Holiday[]> {
  return prisma.holiday.findMany({
    where: {
      date: {
        gte: parseISODate(`${year}-01-01`),
        lte: parseISODate(`${year}-12-31`),
      },
    },
    orderBy: { date: "asc" },
  });
}

export async function getHolidayMap(
  startISO: string,
  endISO: string,
): Promise<Map<string, HolidayMapItem>> {
  const holidays = await prisma.holiday.findMany({
    where: {
      date: {
        gte: parseISODate(startISO),
        lte: parseISODate(endISO),
      },
    },
    orderBy: { date: "asc" },
  });

  return new Map(
    holidays.map((holiday) => [
      toISODate(holiday.date),
      { name: holiday.name, type: holiday.type },
    ]),
  );
}

export async function importHolidayRows(rows: HolidayRow[]): Promise<HolidayImportResult> {
  if (rows.length === 0) {
    throw new AppError(
      "Nenhum feriado válido encontrado. Use o formato data,dia_semana,feriado,tipo.",
      422,
      "NO_HOLIDAYS",
    );
  }

  const dates = rows.map((row) => parseISODate(row.date));
  const existing = await prisma.holiday.findMany({
    where: { date: { in: dates } },
    select: { date: true },
  });
  const existingKeys = new Set(existing.map((holiday) => toISODate(holiday.date)));

  await prisma.$transaction(
    rows.map((row) =>
      prisma.holiday.upsert({
        where: { date: parseISODate(row.date) },
        update: { name: row.name, type: row.type },
        create: {
          date: parseISODate(row.date),
          name: row.name,
          type: row.type,
        },
      }),
    ),
  );

  const updated = rows.filter((row) => existingKeys.has(row.date)).length;
  return {
    created: rows.length - updated,
    updated,
    total: rows.length,
    warnings: [],
  };
}

export async function createHoliday(input: {
  date: string;
  name: string;
  type: string;
  notes?: string | null;
}): Promise<Holiday> {
  return prisma.holiday.upsert({
    where: { date: parseISODate(input.date) },
    update: {
      name: input.name,
      type: input.type,
      notes: input.notes ?? null,
    },
    create: {
      date: parseISODate(input.date),
      name: input.name,
      type: input.type,
      notes: input.notes ?? null,
    },
  });
}

export async function deleteHoliday(id: string): Promise<void> {
  const existing = await prisma.holiday.findUnique({ where: { id } });
  if (!existing) throw new AppError("Feriado não encontrado.", 404, "HOLIDAY_NOT_FOUND");
  await prisma.holiday.delete({ where: { id } });
}

export function holidayTypeClass(type: string): string {
  const normalized = type.toLowerCase();
  if (normalized.includes("nacional")) return "badge-violet";
  if (normalized.includes("estadual")) return "badge-blue";
  if (normalized.includes("municipal")) return "badge-success";
  if (normalized.includes("facultativo") || normalized.includes("ponto")) return "badge-warning";
  return "badge-soft";
}

export function holidayCountByType(holidays: Holiday[]): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>();
  for (const holiday of holidays) {
    counts.set(holiday.type, (counts.get(holiday.type) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}
