import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  format,
  getISOWeek,
  getISOWeekYear,
} from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { ptBR } from "date-fns/locale";
import { env } from "../config/env";
import { MONTH_LABELS } from "../config/constants";

export const DATE_ONLY_FORMAT = "yyyy-MM-dd";

/** Converte uma data "date-only" (YYYY-MM-DD) em Date às 00:00 UTC. */
export function parseISODate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/** Converte um Date em string YYYY-MM-DD usando UTC (seguro para datas date-only). */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseISODate(value);
  return !Number.isNaN(parsed.getTime()) && toISODate(parsed) === value;
}

/** Data de hoje no fuso configurado, como YYYY-MM-DD. */
export function todayISO(): string {
  return formatInTimeZone(new Date(), env.APP_TIMEZONE, DATE_ONLY_FORMAT);
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Segunda-feira da semana que contém a data informada. */
export function startOfWeekISO(input: string | Date): string {
  const date = typeof input === "string" ? parseISODate(input) : input;
  const dayOfWeek = date.getUTCDay(); // 0=domingo ... 6=sábado
  const diffToMonday = (dayOfWeek + 6) % 7;
  return toISODate(addDays(date, -diffToMonday));
}

export function isMondayISO(isoDate: string): boolean {
  return parseISODate(isoDate).getUTCDay() === 1;
}

export function addDaysISO(isoDate: string, amount: number): string {
  return toISODate(addDays(parseISODate(isoDate), amount));
}

export function addWeeksISO(isoDate: string, amount: number): string {
  return toISODate(addWeeks(parseISODate(isoDate), amount));
}

export function daysBetweenISO(startISO: string, endISO: string): number {
  return differenceInCalendarDays(parseISODate(endISO), parseISODate(startISO));
}

export function weeksBetweenISO(startISO: string, endISO: string): number {
  return Math.round(daysBetweenISO(startISO, endISO) / 7);
}

/** Formata uma data date-only no padrão brasileiro, sem deslocamento de fuso. */
export function formatDateBR(isoDate: string, pattern = "dd/MM/yyyy"): string {
  return formatInTimeZone(parseISODate(isoDate), "UTC", pattern, { locale: ptBR });
}

export function formatWeekdayBR(isoDate: string): string {
  return formatInTimeZone(parseISODate(isoDate), "UTC", "EEEE", { locale: ptBR });
}

export function formatMonthYear(month: number, year: number): string {
  return `${MONTH_LABELS[month] ?? ""} de ${year}`;
}

export function monthLabel(month: number): string {
  return MONTH_LABELS[month] ?? "";
}

export function weekRangeLabel(weekStartISO: string, handoffTime = "12:00"): string {
  const endISO = addDaysISO(weekStartISO, 6);
  return `${formatDateBR(weekStartISO)} a ${formatDateBR(endISO)} · até ${handoffTime}`;
}

export function weekRangeShort(weekStartISO: string): string {
  const endISO = addDaysISO(weekStartISO, 6);
  return `${formatDateBR(weekStartISO, "dd/MM")} – ${formatDateBR(endISO, "dd/MM")}`;
}

export interface MonthCell {
  isoDate: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  weekStart: string;
}

export interface MonthWeek {
  weekStart: string;
  days: MonthCell[];
}

/**
 * Matriz de 6 semanas (segunda a domingo) cobrindo o mês informado.
 * month é 0-based.
 */
export function getMonthMatrix(year: number, month: number): MonthWeek[] {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const gridStartISO = startOfWeekISO(toISODate(firstDay));
  const today = todayISO();
  const weeks: MonthWeek[] = [];

  for (let weekIndex = 0; weekIndex < 6; weekIndex += 1) {
    const weekStartISO = addWeeksISO(gridStartISO, weekIndex);
    const days: MonthCell[] = [];

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const isoDate = addDaysISO(weekStartISO, dayIndex);
      const date = parseISODate(isoDate);
      days.push({
        isoDate,
        day: date.getUTCDate(),
        inMonth: date.getUTCMonth() === month && date.getUTCFullYear() === year,
        isToday: isoDate === today,
        isWeekend: dayIndex >= 5,
        weekStart: weekStartISO,
      });
    }

    weeks.push({ weekStart: weekStartISO, days });
  }

  return weeks;
}

/** Todas as semanas (segunda-feira) que tocam o ano informado. */
export function getWeeksOfYear(year: number): string[] {
  const firstMonday = startOfWeekISO(`${year}-01-01`);
  const lastMonday = startOfWeekISO(`${year}-12-31`);
  const totalWeeks = weeksBetweenISO(firstMonday, lastMonday) + 1;

  return Array.from({ length: totalWeeks }, (_, index) => addWeeksISO(firstMonday, index));
}

export function getISOWeekInfo(isoDate: string): { week: number; year: number } {
  const date = parseISODate(isoDate);
  return { week: getISOWeek(date), year: getISOWeekYear(date) };
}

/**
 * Próxima passagem de plantão (domingo, no horário configurado) no fuso da aplicação.
 */
export function nextHandoff(handoffTime = "12:00"): Date {
  const now = new Date();
  const today = formatInTimeZone(now, env.APP_TIMEZONE, DATE_ONLY_FORMAT);
  const sunday = addDaysISO(startOfWeekISO(today), 6);
  let candidate = fromZonedTime(`${sunday} ${handoffTime}:00`, env.APP_TIMEZONE);

  if (candidate.getTime() <= now.getTime()) {
    const nextSunday = addDaysISO(sunday, 7);
    candidate = fromZonedTime(`${nextSunday} ${handoffTime}:00`, env.APP_TIMEZONE);
  }

  return candidate;
}

export function formatDateTimeBR(date: Date): string {
  return formatInTimeZone(date, env.APP_TIMEZONE, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
}

export function formatTimeBR(date: Date): string {
  return formatInTimeZone(date, env.APP_TIMEZONE, "HH:mm", { locale: ptBR });
}

/** Converte uma data/hora local (no fuso da aplicação) em Date. */
export function zonedDateTimeToDate(isoDate: string, time = "00:00"): Date {
  return fromZonedTime(`${isoDate} ${time}:00`, env.APP_TIMEZONE);
}

export function formatDateLongBR(isoDate: string): string {
  return formatInTimeZone(parseISODate(isoDate), "UTC", "EEEE, dd 'de' MMMM 'de' yyyy", {
    locale: ptBR,
  });
}

export function formatShortDateTime(date: Date): string {
  return format(date, "dd/MM/yyyy HH:mm");
}
