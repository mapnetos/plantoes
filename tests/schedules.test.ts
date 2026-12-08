import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveRole } from "../src/services/ad.service";
import { currentAssignmentWeekISO } from "../src/lib/dates";
import { parseHolidayCsv } from "../src/services/holiday.service";
import {
  dayHoursLabel,
  normalizeIntervals,
  normalizeScheduleData,
} from "../src/services/workSchedule.service";
import { REAL_SCHEDULE } from "../src/config/schedules";

describe("feriados", () => {
  it("interpreta o CSV brasileiro com cabeçalho", () => {
    const result = parseHolidayCsv(
      [
        "data,dia_semana,feriado,tipo",
        "01/01/2026,quinta-feira,Confraternização Universal,Nacional",
        "25/12/2026,sexta-feira,Natal,Nacional",
      ].join("\n"),
    );

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      date: "2026-01-01",
      name: "Confraternização Universal",
      type: "Nacional",
    });
    expect(result.warnings).toHaveLength(0);
  });

  it("aceita ponto e vírgula, ISO e remove duplicatas", () => {
    const result = parseHolidayCsv(
      [
        "data;dia_semana;feriado;tipo",
        "2026-05-01;sexta-feira;Dia do Trabalho;Nacional",
        "01/05/2026;sexta-feira;Dia do Trabalho (atualizado);Nacional",
      ].join("\n"),
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.name).toContain("atualizado");
    expect(result.warnings).toHaveLength(1);
  });

  it("ignora linhas com data inválida", () => {
    const result = parseHolidayCsv("31/02/2026,sexta-feira,Data impossível,Nacional");
    expect(result.rows).toHaveLength(0);
    expect(result.warnings[0]).toContain("data inválida");
  });
});

describe("escalas de horário", () => {
  it("normaliza intervalos válidos e descarta inválidos", () => {
    const intervals = normalizeIntervals([
      { start: "20:00", end: "12:00" },
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
      { start: "99:00", end: "20:00" },
    ]);

    expect(intervals).toEqual([
      { start: "10:00", end: "12:00" },
      { start: "14:00", end: "20:00" },
    ]);
  });

  it("usa o expediente de feriado quando a data é feriado", () => {
    const data = normalizeScheduleData(REAL_SCHEDULE);
    expect(dayHoursLabel(data, "2026-12-07", false)).toBe("10:00–12:00, 14:00–20:00");
    expect(dayHoursLabel(data, "2026-12-07", true)).toBe("08:00–12:00");
    expect(dayHoursLabel(data, "2026-12-06", false)).toBe("08:00–12:00");
  });
});

describe("troca de plantão", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("considera a semana anterior antes do horário da troca", () => {
    vi.useFakeTimers();
    // 07/12/2026 09:00 em America/Sao_Paulo (12:00 UTC).
    vi.setSystemTime(new Date("2026-12-07T12:00:00.000Z"));
    expect(currentAssignmentWeekISO(1, "10:00")).toBe("2026-11-30");

    // 07/12/2026 10:01 em America/Sao_Paulo (13:01 UTC).
    vi.setSystemTime(new Date("2026-12-07T13:01:00.000Z"));
    expect(currentAssignmentWeekISO(1, "10:00")).toBe("2026-12-07");
  });
});

describe("regras de grupo do AD", () => {
  it("casa grupo sem acento/maiúsculas e respeita prioridade", () => {
    const rules = [
      {
        id: "1",
        groupName: "n1_sustentacao",
        role: "VIEWER" as const,
        priority: 10,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "2",
        groupName: "LADMI_LANSOFT",
        role: "ADMIN" as const,
        priority: 100,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    expect(resolveRole(["N1_Sustentação"], rules, "VIEWER")).toBe("VIEWER");
    expect(resolveRole(["ladmi_lansoft"], rules, "VIEWER")).toBe("ADMIN");
    expect(resolveRole([], rules, "EDITOR")).toBe("EDITOR");
  });
});
