import { addWeeksISO, getWeeksOfYear, startOfWeekISO, weeksBetweenISO } from "../lib/dates";

export interface RotationEmployee {
  id: string;
  name: string;
  shortName: string;
  sector: string;
  color: string;
  rotationOrder: number;
  active: boolean;
}

export interface RotationSettings {
  anchorDate: string; // YYYY-MM-DD (segunda-feira)
  anchorEmployeeId: string;
  avoidSameSector: boolean;
}

export interface RotationResult {
  employeeId: string;
  weekStart: string;
}

export interface RotationValidation {
  ok: boolean;
  errors: string[];
}

export function normalizeSector(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function sameSector(
  a: Pick<RotationEmployee, "sector">,
  b: Pick<RotationEmployee, "sector">,
): boolean {
  return normalizeSector(a.sector) === normalizeSector(b.sector);
}

export function sortRotation<T extends Pick<RotationEmployee, "rotationOrder">>(
  employees: T[],
): T[] {
  return [...employees].sort((a, b) => a.rotationOrder - b.rotationOrder);
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/**
 * Índice (0-based) da semana em relação à semana âncora.
 * Semanas anteriores retornam valores negativos.
 */
export function weekIndexSinceAnchor(anchorISO: string, weekStartISO: string): number {
  return weeksBetweenISO(startOfWeekISO(anchorISO), startOfWeekISO(weekStartISO));
}

/**
 * Técnico escalado para a semana, aplicando o rodízio puro.
 * O resultado é determinístico: mesma âncora + mesma ordem = mesmo técnico.
 */
export function employeeForWeek(
  weekStartISO: string,
  employees: RotationEmployee[],
  settings: RotationSettings,
): RotationEmployee {
  const rotation = sortRotation(employees).filter((employee) => employee.active);
  if (rotation.length === 0) {
    throw new Error("Nenhum técnico ativo disponível para gerar a escala.");
  }

  const anchorIndex = rotation.findIndex((employee) => employee.id === settings.anchorEmployeeId);
  const baseIndex = anchorIndex >= 0 ? anchorIndex : 0;
  const offset = weekIndexSinceAnchor(settings.anchorDate, weekStartISO);
  const index = positiveModulo(baseIndex + offset, rotation.length);

  return rotation[index] as RotationEmployee;
}

/**
 * Gera todas as semanas do ano (segunda-feira) com o técnico do rodízio.
 */
export function buildYearRotation(
  year: number,
  employees: RotationEmployee[],
  settings: RotationSettings,
): RotationResult[] {
  return getWeeksOfYear(year).map((weekStart) => ({
    weekStart,
    employeeId: employeeForWeek(weekStart, employees, settings).id,
  }));
}

/**
 * Valida a ordem do rodízio. Regra de negócio: técnicos do mesmo setor não podem
 * ficar em semanas consecutivas (incluindo a volta do ciclo).
 */
export function validateRotation(
  employees: RotationEmployee[],
  avoidSameSector: boolean,
): RotationValidation {
  const errors: string[] = [];
  const rotation = sortRotation(employees).filter((employee) => employee.active);

  if (rotation.length === 0) {
    errors.push("Cadastre pelo menos um técnico ativo para montar a escala.");
    return { ok: false, errors };
  }

  const seenOrders = new Set<number>();
  for (const employee of rotation) {
    if (seenOrders.has(employee.rotationOrder)) {
      errors.push("Existem técnicos com a mesma posição no rodízio.");
      break;
    }
    seenOrders.add(employee.rotationOrder);
  }

  if (avoidSameSector && rotation.length > 1) {
    for (let index = 0; index < rotation.length; index += 1) {
      const current = rotation[index] as RotationEmployee;
      const next = rotation[(index + 1) % rotation.length] as RotationEmployee;

      if (sameSector(current, next)) {
        errors.push(
          `Os técnicos ${current.name} e ${next.name} são do mesmo setor (${current.sector}) e não podem ficar em semanas consecutivas.`,
        );
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export interface NeighborWeeks {
  previousEmployee?: Pick<RotationEmployee, "id" | "name" | "sector"> | null;
  nextEmployee?: Pick<RotationEmployee, "id" | "name" | "sector"> | null;
}

/**
 * Verifica se um técnico escolhido manualmente conflita com os vizinhos do mesmo setor.
 */
export function findSectorConflicts(
  employee: Pick<RotationEmployee, "name" | "sector">,
  neighbors: NeighborWeeks,
): string[] {
  const conflicts: string[] = [];

  if (neighbors.previousEmployee && sameSector(employee, neighbors.previousEmployee)) {
    conflicts.push(
      `A semana anterior está com ${neighbors.previousEmployee.name}, do mesmo setor (${employee.sector}).`,
    );
  }

  if (neighbors.nextEmployee && sameSector(employee, neighbors.nextEmployee)) {
    conflicts.push(
      `A semana seguinte está com ${neighbors.nextEmployee.name}, do mesmo setor (${employee.sector}).`,
    );
  }

  return conflicts;
}

/** Retorna a lista de semanas vizinhas de uma semana. */
export function neighborWeekStarts(weekStartISO: string): { previous: string; next: string } {
  return {
    previous: addWeeksISO(weekStartISO, -1),
    next: addWeeksISO(weekStartISO, 1),
  };
}
