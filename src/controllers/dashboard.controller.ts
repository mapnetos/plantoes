import type { Request, Response } from "express";
import { addDaysISO, formatDateLongBR, nextHandoff, toISODate } from "../lib/dates";
import { listEmployees } from "../services/employee.service";
import { getScheduleOverview } from "../services/schedule.service";
import { handoffLabel, getSettingsOrNull } from "../services/settings.service";

export async function dashboard(req: Request, res: Response): Promise<void> {
  const [overview, settings, employees] = await Promise.all([
    getScheduleOverview(),
    getSettingsOrNull(),
    listEmployees(true),
  ]);

  const activeEmployees = employees.filter((employee) => employee.active);
  const current = overview.current;
  const handoffTime = settings?.handoffTime ?? "10:00";
  const handoffWeekday = settings?.handoffWeekday ?? 1;
  const handoffDate = settings ? nextHandoff(handoffTime, handoffWeekday) : null;

  const upcoming = overview.upcoming.map((assignment) => ({
    assignment,
    weekStartISO: toISODate(assignment.weekStart),
    endISO: addDaysISO(toISODate(assignment.weekStart), 6),
  }));

  res.render("dashboard/index", {
    title: "Visão geral",
    current,
    upcoming,
    settings,
    handoffDate,
    handoffTime,
    handoffWeekday,
    handoffLabel: handoffLabel(handoffWeekday, handoffTime),
    activeEmployees,
    totalEmployees: employees.length,
    onboarding: !settings || activeEmployees.length === 0,
    currentWeekISO: current ? toISODate(current.weekStart) : null,
    currentEndISO: current ? addDaysISO(toISODate(current.weekStart), 6) : null,
    currentEndLabel: current ? formatDateLongBR(addDaysISO(toISODate(current.weekStart), 6)) : null,
  });
}
