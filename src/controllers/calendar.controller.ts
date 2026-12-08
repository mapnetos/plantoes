import type { Request, Response } from "express";
import type { Employee } from "@prisma/client";
import { addDaysISO, getMonthMatrix, startOfWeekISO, todayISO, type MonthWeek } from "../lib/dates";
import { getAssignmentMap } from "../services/schedule.service";
import { getSettingsOrNull } from "../services/settings.service";
import { getYear, getMonth } from "./helpers";

interface WeekWithEmployee extends MonthWeek {
  employee: Employee | null;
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

function uniqueSummary(weeks: WeekWithEmployee[]): MonthSummaryItem[] {
  const summary = new Map<string, MonthSummaryItem>();

  for (const week of weeks) {
    if (!week.employee) continue;
    if (!week.days.some((day) => day.inMonth)) continue;

    const existing = summary.get(week.employee.id);
    if (existing) {
      existing.weeks += 1;
      existing.lastWeek = week.weekStart;
    } else {
      summary.set(week.employee.id, {
        employee: week.employee,
        weeks: 1,
        firstWeek: week.weekStart,
        lastWeek: week.weekStart,
      });
    }
  }

  return [...summary.values()].sort((a, b) => a.employee.rotationOrder - b.employee.rotationOrder);
}

export async function monthCalendar(req: Request, res: Response): Promise<void> {
  const today = todayISO();
  const currentYear = Number.parseInt(today.slice(0, 4), 10);
  const currentMonth = Number.parseInt(today.slice(5, 7), 10);

  const year = getYear(req.query.year, currentYear);
  const month = getMonth(req.query.month, currentMonth);
  const matrix = getMonthMatrix(year, month - 1);

  const firstWeek =
    matrix[0]?.weekStart ?? startOfWeekISO(`${year}-${String(month).padStart(2, "0")}-01`);
  const lastWeek = matrix[matrix.length - 1]?.weekStart ?? firstWeek;
  const gridStart = firstWeek;
  const gridEnd = addDaysISO(lastWeek, 6);

  const assignmentMap = await getAssignmentMap(gridStart, gridEnd);
  const settings = await getSettingsOrNull();

  const weeks: WeekWithEmployee[] = matrix.map((week) => {
    const assignment = assignmentMap.get(week.weekStart);
    return { ...week, employee: assignment?.employee ?? null };
  });

  const weekEmployees: Record<string, Employee> = {};
  for (const [weekStart, assignment] of assignmentMap.entries()) {
    weekEmployees[weekStart] = assignment.employee;
  }

  const summary = uniqueSummary(weeks);
  const previous = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  res.render("calendar/month", {
    title: `Calendário · ${String(month).padStart(2, "0")}/${year}`,
    year,
    month,
    weeks,
    weekEmployees,
    summary,
    gridStart,
    gridEnd,
    handoffTime: settings?.handoffTime ?? "12:00",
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

  const assignmentMap = await getAssignmentMap(firstWeek, gridEnd);
  const settings = await getSettingsOrNull();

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
      weeks: matrix.map((week) => ({
        ...week,
        employee: assignmentMap.get(week.weekStart)?.employee ?? null,
      })),
    };
  });

  const legend = [...legendMap.values()]
    .sort((a, b) => a.rotationOrder - b.rotationOrder)
    .map((employee) => ({
      employee,
      weeks: weekCounts.get(employee.id) ?? 0,
    }));

  res.render("calendar/year", {
    title: `Ano ${year}`,
    year,
    months,
    weekEmployees,
    legend,
    handoffTime: settings?.handoffTime ?? "12:00",
    previousYear: year - 1,
    nextYear: year + 1,
    isCurrentYear: year === currentYear,
    today,
  });
}
