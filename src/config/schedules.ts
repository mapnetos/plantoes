/**
 * Escalas de horário padrão e presets conhecidos.
 * Domingo = 0, segunda = 1, ... sábado = 6 (mesma convenção de Date#getUTCDay).
 */

export interface TimeInterval {
  start: string;
  end: string;
}

export type WeekdayIntervals = Record<string, TimeInterval[]>;

export interface WorkScheduleData {
  weekdays: WeekdayIntervals;
  holidays: TimeInterval[];
}

export const WEEKDAY_LABELS_SUN = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

export const WEEKDAY_SHORT_SUN = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

export const WEEKDAY_KEYS = ["0", "1", "2", "3", "4", "5", "6"] as const;

function intervals(...pairs: Array<[string, string]>): TimeInterval[] {
  return pairs.map(([start, end]) => ({ start, end }));
}

/** Modelo real da operação: segunda a sexta 10–20 com almoço, sábado reduzido e domingo/feriado 8–12. */
export const REAL_SCHEDULE: WorkScheduleData = {
  weekdays: {
    "0": intervals(["08:00", "12:00"]),
    "1": intervals(["10:00", "12:00"], ["14:00", "20:00"]),
    "2": intervals(["10:00", "12:00"], ["14:00", "20:00"]),
    "3": intervals(["10:00", "12:00"], ["14:00", "20:00"]),
    "4": intervals(["10:00", "12:00"], ["14:00", "20:00"]),
    "5": intervals(["10:00", "12:00"], ["14:00", "20:00"]),
    "6": intervals(["08:00", "12:00"], ["15:00", "17:00"]),
  },
  holidays: intervals(["08:00", "12:00"]),
};

export const COVERAGE_24X7: WorkScheduleData = {
  weekdays: Object.fromEntries(WEEKDAY_KEYS.map((key) => [key, intervals(["00:00", "23:59"])])),
  holidays: intervals(["00:00", "23:59"]),
};

export const COMMERCIAL_SCHEDULE: WorkScheduleData = {
  weekdays: {
    "0": [],
    "1": intervals(["08:00", "12:00"], ["13:30", "18:00"]),
    "2": intervals(["08:00", "12:00"], ["13:30", "18:00"]),
    "3": intervals(["08:00", "12:00"], ["13:30", "18:00"]),
    "4": intervals(["08:00", "12:00"], ["13:30", "18:00"]),
    "5": intervals(["08:00", "12:00"], ["13:30", "18:00"]),
    "6": [],
  },
  holidays: [],
};

export const EXTENDED_SCHEDULE: WorkScheduleData = {
  weekdays: {
    "0": [],
    "1": intervals(["08:00", "12:00"], ["13:00", "20:00"]),
    "2": intervals(["08:00", "12:00"], ["13:00", "20:00"]),
    "3": intervals(["08:00", "12:00"], ["13:00", "20:00"]),
    "4": intervals(["08:00", "12:00"], ["13:00", "20:00"]),
    "5": intervals(["08:00", "12:00"], ["13:00", "20:00"]),
    "6": intervals(["08:00", "12:00"]),
  },
  holidays: intervals(["08:00", "12:00"]),
};

export const EMPTY_SCHEDULE: WorkScheduleData = {
  weekdays: { "0": [], "1": [], "2": [], "3": [], "4": [], "5": [], "6": [] },
  holidays: [],
};

export const SCHEDULE_PRESETS = [
  {
    id: "real",
    name: "Plantão estendido (real)",
    description: "Seg–sex 10–20 com 2h de almoço; sábado 8–12 e 15–17; domingo/feriado 8–12.",
    data: REAL_SCHEDULE,
  },
  {
    id: "24x7",
    name: "Cobertura 24×7",
    description: "Plantão contínuo todos os dias, inclusive fins de semana e feriados.",
    data: COVERAGE_24X7,
  },
  {
    id: "comercial",
    name: "Horário comercial",
    description: "Seg–sex 8–12 e 13:30–18; sem cobertura em fins de semana e feriados.",
    data: COMMERCIAL_SCHEDULE,
  },
  {
    id: "estendido",
    name: "Expediente estendido",
    description: "Seg–sex 8–20 com almoço; sábado pela manhã; sem cobertura aos domingos.",
    data: EXTENDED_SCHEDULE,
  },
] as const;

export const DEFAULT_SCHEDULE_NAME = SCHEDULE_PRESETS[0].name;
export const DEFAULT_SCHEDULE_DESCRIPTION = SCHEDULE_PRESETS[0].description;
