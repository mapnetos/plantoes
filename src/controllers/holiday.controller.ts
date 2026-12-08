import type { Request, Response } from "express";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import { formatZodErrors, holidaySchema } from "../lib/validation";
import { prisma } from "../lib/prisma";
import { todayISO } from "../lib/dates";
import {
  createHoliday,
  deleteHoliday,
  holidayCountByType,
  importHolidayRows,
  listHolidays,
  parseHolidayCsv,
} from "../services/holiday.service";
import { formString, getYear } from "./helpers";

function currentYear(): number {
  return Number.parseInt(todayISO().slice(0, 4), 10);
}

async function renderPage(
  res: Response,
  options: {
    status?: number;
    year: number;
    formError?: string;
    fieldErrors?: Record<string, string>;
    values?: { date: string; name: string; type: string; notes: string };
  },
): Promise<void> {
  const [holidays, allYears] = await Promise.all([
    listHolidays(options.year),
    prisma.holiday.findMany({ select: { date: true }, orderBy: { date: "asc" } }),
  ]);

  const years = new Set<number>([
    currentYear() - 1,
    currentYear(),
    currentYear() + 1,
    options.year,
  ]);
  for (const holiday of allYears) years.add(holiday.date.getUTCFullYear());

  res.status(options.status ?? 200).render("holidays/index", {
    title: "Feriados",
    activeTab: "feriados",
    year: options.year,
    years: [...years].sort((a, b) => a - b),
    holidays,
    counts: holidayCountByType(holidays),
    formError: options.formError ?? null,
    fieldErrors: options.fieldErrors ?? {},
    values: options.values ?? {
      date: `${options.year}-01-01`,
      name: "",
      type: "Nacional",
      notes: "",
    },
  });
}

export async function index(req: Request, res: Response): Promise<void> {
  const year = getYear(req.query.year, currentYear());
  await renderPage(res, { year });
}

export async function importCsv(req: Request, res: Response): Promise<void> {
  const year = getYear(req.body.year, currentYear());
  const csv = formString(req.body, "csv");

  if (!csv.trim()) {
    setFlash(req, "error", "Cole o conteúdo CSV dos feriados antes de importar.");
    res.redirect(`/plantoes/feriados?year=${year}`);
    return;
  }
  if (csv.length > 200_000) {
    setFlash(req, "error", "O conteúdo CSV é muito grande. Limite: 200.000 caracteres.");
    res.redirect(`/plantoes/feriados?year=${year}`);
    return;
  }

  try {
    const parsed = parseHolidayCsv(csv);
    const result = await importHolidayRows(parsed.rows);
    const warnings = [...parsed.warnings, ...result.warnings].slice(0, 4);
    await recordAudit(req, {
      action: "HOLIDAYS_IMPORTED",
      entity: "Holiday",
      details: {
        created: result.created,
        updated: result.updated,
        total: result.total,
        warnings: warnings.length,
      },
    });
    setFlash(
      req,
      warnings.length > 0 ? "warning" : "success",
      `Feriados importados: ${result.created} novo(s) e ${result.updated} atualizado(s).${
        warnings.length > 0 ? ` ${warnings.join(" ")}` : ""
      }`,
    );
  } catch (error) {
    setFlash(
      req,
      "error",
      error instanceof AppError ? error.message : "Não foi possível importar os feriados.",
    );
  }

  res.redirect(`/plantoes/feriados?year=${year}`);
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = holidaySchema.safeParse(req.body);
  if (!parsed.success) {
    const year = getYear(req.body.year, currentYear());
    await renderPage(res, {
      status: 422,
      year,
      fieldErrors: formatZodErrors(parsed.error),
      values: {
        date: formString(req.body, "date"),
        name: formString(req.body, "name"),
        type: formString(req.body, "type", "Nacional"),
        notes: formString(req.body, "notes"),
      },
    });
    return;
  }

  const holiday = await createHoliday(parsed.data);
  await recordAudit(req, {
    action: "HOLIDAY_SAVED",
    entity: "Holiday",
    entityId: holiday.id,
    details: { date: parsed.data.date, name: parsed.data.name, type: parsed.data.type },
  });
  setFlash(req, "success", `Feriado ${holiday.name} salvo.`);
  res.redirect(`/plantoes/feriados?year=${holiday.date.getUTCFullYear()}`);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const holiday = await prisma.holiday.findUnique({ where: { id } });
  const year = holiday ? holiday.date.getUTCFullYear() : currentYear();

  try {
    await deleteHoliday(id);
    await recordAudit(req, {
      action: "HOLIDAY_DELETED",
      entity: "Holiday",
      entityId: id,
      details: { date: holiday?.date ?? null, name: holiday?.name ?? null },
    });
    setFlash(req, "success", "Feriado removido.");
  } catch (error) {
    setFlash(
      req,
      "error",
      error instanceof AppError ? error.message : "Não foi possível remover o feriado.",
    );
  }

  res.redirect(`/plantoes/feriados?year=${year}`);
}
