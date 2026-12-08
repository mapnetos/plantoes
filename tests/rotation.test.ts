import { describe, expect, it } from "vitest";
import { addWeeksISO, getMonthMatrix, getWeeksOfYear, startOfWeekISO } from "../src/lib/dates";
import {
  employeeForWeek,
  findSectorConflicts,
  validateRotation,
  weekIndexSinceAnchor,
  type RotationEmployee,
  type RotationSettings,
} from "../src/services/rotation.service";

const employees: RotationEmployee[] = [
  {
    id: "francois",
    name: "François",
    shortName: "François",
    sector: "Equipe A",
    color: "#0f766e",
    rotationOrder: 1,
    active: true,
  },
  {
    id: "tecnico-2",
    name: "Técnico 2",
    shortName: "Técnico 2",
    sector: "Equipe B",
    color: "#2563eb",
    rotationOrder: 2,
    active: true,
  },
  {
    id: "diniz",
    name: "Diniz",
    shortName: "Diniz",
    sector: "Equipe A",
    color: "#b45309",
    rotationOrder: 3,
    active: true,
  },
  {
    id: "rodger",
    name: "Rodger",
    shortName: "Rodger",
    sector: "Equipe B",
    color: "#7c3aed",
    rotationOrder: 4,
    active: true,
  },
];

const settings: RotationSettings = {
  anchorDate: "2026-11-30",
  anchorEmployeeId: "francois",
  avoidSameSector: true,
};

describe("rodízio semanal", () => {
  it("segue a ordem conhecida a partir da âncora", () => {
    expect(employeeForWeek("2026-11-30", employees, settings).id).toBe("francois");
    expect(employeeForWeek("2026-12-07", employees, settings).id).toBe("tecnico-2");
    expect(employeeForWeek("2026-12-14", employees, settings).id).toBe("diniz");
    expect(employeeForWeek("2026-12-21", employees, settings).id).toBe("rodger");
    expect(employeeForWeek("2026-12-28", employees, settings).id).toBe("francois");
  });

  it("calcula semanas anteriores à âncora", () => {
    expect(weekIndexSinceAnchor(settings.anchorDate, "2026-11-23")).toBe(-1);
    expect(employeeForWeek("2026-11-23", employees, settings).id).toBe("rodger");
  });

  it("ignora técnicos inativos", () => {
    const withInactive = employees.map((employee) =>
      employee.id === "tecnico-2" ? { ...employee, active: false } : employee,
    );

    expect(employeeForWeek("2026-12-07", withInactive, settings).id).toBe("diniz");
  });

  it("valida a alternância de setores no ciclo completo", () => {
    expect(validateRotation(employees, true).ok).toBe(true);

    const sameSector = employees.map((employee, index) => ({
      ...employee,
      sector: index % 2 === 0 ? "Equipe A" : "Equipe B",
    }));

    expect(validateRotation(sameSector, true).ok).toBe(true);

    const conflicting = employees.map((employee) => ({ ...employee, sector: "Equipe A" }));
    const result = validateRotation(conflicting, true);

    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(validateRotation(conflicting, false).ok).toBe(true);
  });

  it("detecta conflito de setor com semanas vizinhas", () => {
    const conflicts = findSectorConflicts(
      { name: "François", sector: "Equipe A" },
      {
        previousEmployee: { id: "diniz", name: "Diniz", sector: "Equipe A" },
        nextEmployee: { id: "rodger", name: "Rodger", sector: "Equipe B" },
      },
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toContain("Diniz");
  });
});

describe("calendário", () => {
  it("inicia a semana na segunda-feira", () => {
    expect(startOfWeekISO("2026-12-08")).toBe("2026-12-07");
    expect(startOfWeekISO("2026-12-13")).toBe("2026-12-07");
    expect(addWeeksISO("2026-12-07", 1)).toBe("2026-12-14");
  });

  it("monta a matriz do mês em seis semanas de domingo a sábado", () => {
    const matrix = getMonthMatrix(2026, 11);

    expect(matrix).toHaveLength(6);
    expect(matrix[0]?.weekStart).toBe("2026-11-29");
    expect(matrix[0]?.days).toHaveLength(7);
    expect(matrix[0]?.days[0]?.isoDate).toBe("2026-11-29");
    expect(matrix[0]?.days[0]?.weekStart).toBe("2026-11-23");
    expect(matrix[0]?.days[0]?.isWeekend).toBe(true);
    expect(matrix[0]?.days[6]?.isWeekend).toBe(true);
    expect(matrix[5]?.days[6]?.isoDate).toBe("2027-01-09");
  });

  it("lista todas as semanas que tocam o ano", () => {
    const weeks = getWeeksOfYear(2026);

    expect(weeks[0]).toBe("2025-12-29");
    expect(weeks.at(-1)).toBe("2026-12-28");
    expect(weeks).toHaveLength(53);
  });
});
