import type { Request, Response } from "express";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import {
  addDaysISO,
  getISOWeekInfo,
  getWeeksOfYear,
  isValidISODate,
  isMondayISO,
  todayISO,
  toISODate,
} from "../lib/dates";
import { assignmentOverrideSchema, formatZodErrors } from "../lib/validation";
import {
  clearManualAssignment,
  clearManualYear,
  ensureYear,
  getRange,
  resetYear,
  setManualAssignment,
} from "../services/schedule.service";
import {
  getRotationEmployees,
  getSettingsOrNull,
  handoffLabel,
} from "../services/settings.service";
import { validateRotation } from "../services/rotation.service";
import { getYear } from "./helpers";

export async function index(req: Request, res: Response): Promise<void> {
  const currentYear = Number.parseInt(todayISO().slice(0, 4), 10);
  const year = getYear(req.query.year, currentYear);
  const weeks = getWeeksOfYear(year);

  await ensureYear(year);

  const firstWeek = weeks[0];
  const lastWeek = weeks[weeks.length - 1];
  const assignments = firstWeek && lastWeek ? await getRange(firstWeek, lastWeek) : [];
  const assignmentMap = new Map(
    assignments.map((assignment) => [toISODate(assignment.weekStart), assignment]),
  );

  const employees = await getRotationEmployees();
  const settings = await getSettingsOrNull();
  const validation = validateRotation(employees, settings?.avoidSameSector ?? true);

  const rows = weeks.map((weekStart) => {
    const assignment = assignmentMap.get(weekStart);
    const info = getISOWeekInfo(weekStart);
    return {
      weekStart,
      weekEnd: addDaysISO(weekStart, 6),
      weekNumber: info.week,
      isoYear: info.year,
      assignment: assignment ?? null,
      employee: assignment?.employee ?? null,
      isCurrentWeek: weekStart <= todayISO() && addDaysISO(weekStart, 6) >= todayISO(),
    };
  });

  const counts = employees
    .map((employee) => ({
      employee,
      weeks: rows.filter((row) => row.employee?.id === employee.id).length,
    }))
    .sort((a, b) => b.weeks - a.weeks || a.employee.rotationOrder - b.employee.rotationOrder);

  const manualCount = rows.filter((row) => row.assignment?.source === "MANUAL").length;
  const yearOptions = Array.from(
    new Set(
      [
        currentYear - 3,
        currentYear - 2,
        currentYear - 1,
        currentYear,
        currentYear + 1,
        currentYear + 2,
        currentYear + 3,
        year,
      ].filter((value) => value >= 2000 && value <= 2100),
    ),
  ).sort((a, b) => a - b);

  res.render("schedule/index", {
    title: `Escala de ${year}`,
    year,
    rows,
    employees,
    settings,
    validation,
    counts,
    manualCount,
    automationCount: rows.length - manualCount,
    yearOptions,
    totalWeeks: rows.length,
    handoffTime: settings?.handoffTime ?? "10:00",
    handoffWeekday: settings?.handoffWeekday ?? 1,
    handoffLabel: handoffLabel(settings?.handoffWeekday ?? 1, settings?.handoffTime ?? "10:00"),
  });
}

export async function override(req: Request, res: Response): Promise<void> {
  const weekStart = req.params.weekStart as string;
  const year = getYear(req.body.year, Number.parseInt(todayISO().slice(0, 4), 10));

  if (!isValidISODate(weekStart) || !isMondayISO(weekStart)) {
    setFlash(req, "error", "Semana inválida. A escala é organizada por segundas-feiras.");
    res.redirect(`/plantao?year=${year}`);
    return;
  }

  const parsed = assignmentOverrideSchema.safeParse(req.body);
  if (!parsed.success) {
    setFlash(req, "error", Object.values(formatZodErrors(parsed.error))[0] ?? "Dados inválidos.");
    res.redirect(`/plantao?year=${year}`);
    return;
  }

  try {
    const assignment = await setManualAssignment(
      weekStart,
      parsed.data.employeeId,
      parsed.data.notes,
      req.currentUser?.email ?? "sistema",
    );

    await recordAudit(req, {
      action: "ASSIGNMENT_MANUAL_SET",
      entity: "Assignment",
      entityId: assignment.id,
      details: {
        weekStart,
        employee: assignment.employee.name,
        notes: parsed.data.notes ?? null,
      },
    });

    setFlash(
      req,
      "success",
      `Plantão da semana de ${weekStart} ajustado para ${assignment.employee.name}.`,
    );
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect(`/plantao?year=${year}`);
}

export async function clearOverride(req: Request, res: Response): Promise<void> {
  const weekStart = req.params.weekStart as string;
  const year = getYear(req.body.year, Number.parseInt(todayISO().slice(0, 4), 10));

  if (!isValidISODate(weekStart) || !isMondayISO(weekStart)) {
    setFlash(req, "error", "Semana inválida.");
    res.redirect(`/plantao?year=${year}`);
    return;
  }

  try {
    await clearManualAssignment(weekStart);
    await recordAudit(req, {
      action: "ASSIGNMENT_MANUAL_CLEARED",
      entity: "Assignment",
      details: { weekStart },
    });
    setFlash(req, "success", "Ajuste manual removido. O rodízio padrão foi restaurado.");
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect(`/plantao?year=${year}`);
}

export async function clearAllManual(req: Request, res: Response): Promise<void> {
  const year = getYear(req.params.year, Number.parseInt(todayISO().slice(0, 4), 10));

  try {
    const removed = await clearManualYear(year);
    await recordAudit(req, {
      action: "ASSIGNMENT_MANUAL_CLEARED_YEAR",
      entity: "Assignment",
      details: { year, removed },
    });
    setFlash(req, "success", `${removed} ajuste(s) manual(is) de ${year} removido(s).`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect(`/plantao?year=${year}`);
}

export async function resetYearHandler(req: Request, res: Response): Promise<void> {
  const year = getYear(req.params.year, Number.parseInt(todayISO().slice(0, 4), 10));

  try {
    await resetYear(year);
    await recordAudit(req, {
      action: "ASSIGNMENT_YEAR_RESET",
      entity: "Assignment",
      details: { year },
    });
    setFlash(req, "warning", `A escala de ${year} foi recalculada pelo rodízio padrão.`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect(`/plantao?year=${year}`);
}
