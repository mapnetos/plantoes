import type { Request, Response } from "express";
import type { Employee } from "@prisma/client";
import { addDaysISO, getMonthMatrix, startOfWeekISO, todayISO, type MonthCell } from "../lib/dates";
import { getAssignmentMap } from "../services/schedule.service";
import { getSettingsOrNull, handoffLabel } from "../services/settings.service";
import { getHolidayMap, type HolidayMapItem } from "../services/holiday.service";
import { dayHoursLabel, getDefaultSchedule, scheduleData } from "../services/workSchedule.service";
import { REAL_SCHEDULE, type WorkScheduleData } from "../config/schedules";
import { getYear, getMonth } from "./helpers";

interface DayWithDetails extends MonthCell {
  employee: Employee | null;
  holiday: HolidayMapItem | null;
  hours: string;
  weekEnd: string;
}

interface WeekWithDetails {
  weekStart: string;
  days: DayWithDetails[];
}

interface MonthSummaryItem {
  employee: Employee;
  weeks: number;
  firstWeek: string;
  lastWeek: string;
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function uniqueSummary(weeks: WeekWithDetails[]): MonthSummaryItem[] {
  const summary = new Map<string, MonthSummaryItem>();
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

function detailsForDays(
  matrix: ReturnType<typeof getMonthMatrix>,
  assignments: Awaited<ReturnType<typeof getAssignmentMap>>,
  holidays: Awaited<ReturnType<typeof getHolidayMap>>,
  schedule: WorkScheduleData,
): WeekWithDetails[] {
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

async function scheduleContext(): Promise<{
  data: WorkScheduleData;
  name: string;
}> {
  const schedule = await getDefaultSchedule();
  return {
    data: schedule ? scheduleData(schedule) : REAL_SCHEDULE,
    name: schedule?.name ?? "Escala padrão",
  };
}

export async function monthCalendar(req: Request, res: Response): Promise<void> {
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

  const [assignmentMap, holidayMap, settings, schedule] = await Promise.all([
    getAssignmentMap(gridStart, gridEnd),
    getHolidayMap(gridStart, gridEnd),
    getSettingsOrNull(),
    scheduleContext(),
  ]);

  const weeks = detailsForDays(matrix, assignmentMap, holidayMap, schedule.data);
  const weekEmployees: Record<string, Employee> = {};
  for (const [weekStart, assignment] of assignmentMap.entries()) {
    weekEmployees[weekStart] = assignment.employee;
  }

  const summary = uniqueSummary(weeks);
  const previous = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const handoffTime = settings?.handoffTime ?? "10:00";
  const handoffWeekday = settings?.handoffWeekday ?? 1;

  res.render("calendar/month", {
    title: `Calendário · ${String(month).padStart(2, "0")}/${year}`,
    year,
    month,
    weeks,
    weekEmployees,
    summary,
    gridStart,
    gridEnd,
    handoffTime,
    handoffWeekday,
    handoffLabel: handoffLabel(handoffWeekday, handoffTime),
    scheduleName: schedule.name,
    previous,
    next,
    isCurrentMonth: year === currentYear && month === currentMonth,
    today,
  });
}

export async function yearCalendar(req: Request, res: Response): Promise<void> {
  const today = todayISO();
  const currentYear = Number.parseInt(today.slice(0, 4), 10);
  const year = getYear(req.query.year, currentYear);

  const firstWeek = startOfWeekISO(`${year}-01-01`);
  const lastWeek = startOfWeekISO(`${year}-12-31`);
  const gridEnd = addDaysISO(lastWeek, 6);

  const [assignmentMap, holidayMap, settings, schedule] = await Promise.all([
    getAssignmentMap(firstWeek, gridEnd),
    getHolidayMap(`${year}-01-01`, `${year}-12-31`),
    getSettingsOrNull(),
    scheduleContext(),
  ]);

  const weekEmployees: Record<string, Employee> = {};
  const legendMap = new Map<string, Employee>();
  const weekCounts = new Map<string, number>();

  for (const [weekStart, assignment] of assignmentMap.entries()) {
    weekEmployees[weekStart] = assignment.employee;
    legendMap.set(assignment.employee.id, assignment.employee);
    weekCounts.set(assignment.employee.id, (weekCounts.get(assignment.employee.id) ?? 0) + 1);
  }

  const months = Array.from({ length: 12 }, (_, index) => {
    const matrix = getMonthMatrix(year, index);
    return {
      index,
      label: res.locals.monthLabels[index] as string,
      weeks: detailsForDays(matrix, assignmentMap, holidayMap, schedule.data),
    };
  });

  const legend = [...legendMap.values()]
    .sort((a, b) => a.rotationOrder - b.rotationOrder)
    .map((employee) => ({
      employee,
      weeks: weekCounts.get(employee.id) ?? 0,
    }));

  const handoffTime = settings?.handoffTime ?? "10:00";
  const handoffWeekday = settings?.handoffWeekday ?? 1;

  res.render("calendar/year", {
    title: `Ano ${year}`,
    year,
    months,
    weekEmployees,
    legend,
    handoffTime,
    handoffWeekday,
    handoffLabel: handoffLabel(handoffWeekday, handoffTime),
    scheduleName: schedule.name,
    holidayCount: holidayMap.size,
    previousYear: year - 1,
    nextYear: year + 1,
    isCurrentYear: year === currentYear,
    today,
  });
}
