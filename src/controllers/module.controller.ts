import type { Request, Response } from "express";
import { todayISO } from "../lib/dates";
import { getScheduleOverview } from "../services/schedule.service";
import { listEmployees } from "../services/employee.service";
import { getSettingsOrNull } from "../services/settings.service";
import { listHolidays } from "../services/holiday.service";
import { getDefaultSchedule, listSchedules, scheduleData } from "../services/workSchedule.service";
import { WEEKDAY_KEYS } from "../config/schedules";

export async function plantoesModule(_req: Request, res: Response): Promise<void> {
  const year = Number.parseInt(todayISO().slice(0, 4), 10);
  const [overview, settings, employees, holidays, schedules, defaultSchedule] = await Promise.all([
    getScheduleOverview(),
    getSettingsOrNull(),
    listEmployees(true),
    listHolidays(year),
    listSchedules(),
    getDefaultSchedule(),
  ]);

  const activeEmployees = employees.filter((employee) => employee.active);
  const schedule = defaultSchedule ? scheduleData(defaultSchedule) : null;

  res.render("modules/plantoes", {
    title: "Plantões",
    activeTab: "modulo",
    current: overview.current,
    upcoming: overview.upcoming,
    settings,
    activeEmployees,
    holidays,
    holidayYear: year,
    schedules,
    defaultSchedule,
    scheduleData: schedule,
    weekdayKeys: WEEKDAY_KEYS,
    quickLinks: [
      {
        href: "/calendario",
        title: "Calendário mensal",
        description: "Visão do mês com cores, feriados e horários de cada semana.",
        icon: "calendar",
      },
      {
        href: "/calendario/ano",
        title: "Calendário anual",
        description: "Os 12 meses consolidados para impressão e conferência.",
        icon: "year",
      },
      {
        href: "/plantao",
        title: "Escala do ano",
        description: "Semanas, ajustes manuais e recálculo do rodízio.",
        icon: "schedule",
      },
      {
        href: "/plantoes/feriados",
        title: "Feriados",
        description: "Importe o CSV do ano e mantenha o calendário atualizado.",
        icon: "holiday",
      },
      {
        href: "/plantoes/escalas",
        title: "Escalas de horário",
        description: "Expediente por dia da semana, almoço e cobertura de feriados.",
        icon: "clock",
      },
      {
        href: "/funcionarios",
        title: "Técnicos",
        description: "Equipe, setores, cores e ordem do rodízio.",
        icon: "people",
      },
    ],
  });
}
