import type { Request, Response } from "express";
import {
  addDaysISO,
  formatDateLongBR,
  nextHandoff,
  toISODate,
  zonedDateTimeToDate,
} from "../lib/dates";
import { listEmployees } from "../services/employee.service";
import { getScheduleOverview } from "../services/schedule.service";
import { getSettingsOrNull } from "../services/settings.service";

export async function dashboard(req: Request, res: Response): Promise<void> {
  const [overview, settings, employees] = await Promise.all([
    getScheduleOverview(),
    getSettingsOrNull(),
    listEmployees(true),
  ]);

  const activeEmployees = employees.filter((employee) => employee.active);
  const current = overview.current;
  const now = new Date();

  let handoffDate: Date | null = null;
  if (settings) {
    const candidate = current
      ? zonedDateTimeToDate(addDaysISO(toISODate(current.weekStart), 6), settings.handoffTime)
      : nextHandoff(settings.handoffTime);
    handoffDate =
      candidate.getTime() > now.getTime() ? candidate : nextHandoff(settings.handoffTime);
  }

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
    handoffTime: settings?.handoffTime ?? "12:00",
    activeEmployees,
    totalEmployees: employees.length,
    onboarding: !settings || activeEmployees.length === 0,
    currentWeekISO: current ? toISODate(current.weekStart) : null,
    currentEndISO: current ? addDaysISO(toISODate(current.weekStart), 6) : null,
    currentEndLabel: current ? formatDateLongBR(addDaysISO(toISODate(current.weekStart), 6)) : null,
  });
}
