import type { Request, Response } from "express";
import type { Employee } from "@prisma/client";
import { addDaysISO, getMonthMatrix, startOfWeekISO, todayISO, type MonthCell } from "../lib/dates";
import { prisma } from "../lib/prisma";
import { getAssignmentMap, getScheduleOverview } from "../services/schedule.service";
import { getSettingsOrNull, handoffLabel } from "../services/settings.service";
import { getHolidayMap, type HolidayMapItem } from "../services/holiday.service";
import { dayHoursLabel, getDefaultSchedule, scheduleData } from "../services/workSchedule.service";
import { REAL_SCHEDULE, type WorkScheduleData } from "../config/schedules";
import { getMonth, getYear } from "./helpers";

interface PublicDay extends MonthCell {
  employee: Employee | null;
  holiday: HolidayMapItem | null;
  hours: string;
  weekEnd: string;
}

interface PublicWeek {
  weekStart: string;
  days: PublicDay[];
}

interface PublicSummaryItem {
  employee: Employee;
  weeks: number;
  firstWeek: string;
  lastWeek: string;
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function detailsForDays(
  matrix: ReturnType<typeof getMonthMatrix>,
  assignments: Awaited<ReturnType<typeof getAssignmentMap>>,
  holidays: Awaited<ReturnType<typeof getHolidayMap>>,
  schedule: WorkScheduleData,
): PublicWeek[] {
  return matrix.map((week) => ({
    weekStart: week.weekStart,
    days: week.days.map((day) => {
      const holiday = holidays.get(day.isoDate) ?? null;
      return {
        ...day,
        employee: assignments.get(day.weekStart)?.employee ?? null,
        holiday,
        hours: dayHoursLabel(schedule, day.isoDate, Boolean(holiday)),
        weekEnd: addDaysISO(day.weekStart, 6),
      };
    }),
  }));
}

function uniqueSummary(weeks: PublicWeek[]): PublicSummaryItem[] {
  const summary = new Map<string, PublicSummaryItem>();
  const seenWeeks = new Set<string>();

  for (const week of weeks) {
    for (const day of week.days) {
      if (!day.inMonth || !day.employee) continue;
      if (seenWeeks.has(day.weekStart)) continue;
      seenWeeks.add(day.weekStart);

      const existing = summary.get(day.employee.id);
      if (existing) {
        existing.weeks += 1;
        existing.lastWeek = day.weekStart;
      } else {
        summary.set(day.employee.id, {
          employee: day.employee,
          weeks: 1,
          firstWeek: day.weekStart,
          lastWeek: day.weekStart,
        });
      }
    }
  }

  return [...summary.values()]
    .map((item) => ({ ...item }))
    .sort((a, b) => a.employee.rotationOrder - b.employee.rotationOrder);
}

function renderNotFound(res: Response): void {
  res.status(404).render("errors/error", {
    layout: "layouts/auth",
    title: "Não encontrado",
    status: 404,
    message: "Página não encontrada.",
    code: "NOT_FOUND",
    fieldErrors: {},
    stack: undefined,
    currentUser: undefined,
  });
}

export async function publicMonth(req: Request, res: Response): Promise<void> {
  const token = typeof req.params.token === "string" ? req.params.token : "";
  const publicSettings = await prisma.settings.findUnique({
    where: { id: 1 },
    select: { publicCalendarEnabled: true, publicCalendarToken: true },
  });

  if (
    !publicSettings?.publicCalendarEnabled ||
    !publicSettings.publicCalendarToken ||
    publicSettings.publicCalendarToken !== token
  ) {
    renderNotFound(res);
    return;
  }

  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");

  const today = todayISO();
  const currentYear = Number.parseInt(today.slice(0, 4), 10);
  const currentMonth = Number.parseInt(today.slice(5, 7), 10);
  const year = getYear(req.query.year, currentYear);
  const month = getMonth(req.query.month, currentMonth);
  const matrix = getMonthMatrix(year, month - 1);

  const gridStart =
    matrix[0]?.weekStart ?? startOfWeekISO(`${year}-${String(month).padStart(2, "0")}-01`);
  const lastRow = matrix[matrix.length - 1]?.weekStart ?? gridStart;
  const gridEnd = addDaysISO(lastRow, 6);

  const [assignmentMap, holidayMap, settings, schedule, overview] = await Promise.all([
    getAssignmentMap(gridStart, gridEnd),
    getHolidayMap(gridStart, gridEnd),
    getSettingsOrNull(),
    getDefaultSchedule(),
    getScheduleOverview(),
  ]);

  const scheduleDefinition = schedule ? scheduleData(schedule) : REAL_SCHEDULE;
  const weeks = detailsForDays(matrix, assignmentMap, holidayMap, scheduleDefinition);
  const summary = uniqueSummary(weeks);
  const handoffTime = settings?.handoffTime ?? "10:00";
  const handoffWeekday = settings?.handoffWeekday ?? 1;
  const previous = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  res.render("public/plantoes", {
    layout: "layouts/public",
    title: "Plantões",
    token,
    year,
    month,
    weeks,
    summary,
    previous,
    next,
    isCurrentMonth: year === currentYear && month === currentMonth,
    today,
    handoffTime,
    handoffWeekday,
    handoffLabel: handoffLabel(handoffWeekday, handoffTime),
    scheduleName: schedule?.name ?? "Escala padrão",
    current: overview.current,
    upcoming: overview.upcoming,
  });
}
