import type { Employee } from "@prisma/client";
import { AppError, NotFoundError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import type { EmployeeInput } from "../lib/validation";
import { regenerateFutureRotation } from "./schedule.service";
import { getSettingsOrNull, getRotationEmployees } from "./settings.service";
import { startOfWeekISO, todayISO } from "../lib/dates";
import { validateRotation, type RotationEmployee } from "./rotation.service";

export type EmployeeWithCount = Employee & { _count?: { assignments: number } };

export async function listEmployees(includeInactive = true): Promise<EmployeeWithCount[]> {
  return prisma.employee.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: { rotationOrder: "asc" },
    include: { _count: { select: { assignments: true } } },
  });
}

export async function getEmployeeById(id: string): Promise<Employee> {
  const employee = await prisma.employee.findUnique({ where: { id } });
  if (!employee) throw new NotFoundError("Técnico não encontrado.");
  return employee;
}

function toRotationCandidate(
  employee: Pick<
    Employee,
    "id" | "name" | "shortName" | "sector" | "color" | "rotationOrder" | "active"
  >,
): RotationEmployee {
  return {
    id: employee.id,
    name: employee.name,
    shortName: employee.shortName,
    sector: employee.sector,
    color: employee.color,
    rotationOrder: employee.rotationOrder,
    active: employee.active,
  };
}

async function assertCandidateRotation(candidates: RotationEmployee[]): Promise<void> {
  const settings = await getSettingsOrNull();
  if (!settings) return;

  const validation = validateRotation(candidates, settings.avoidSameSector);
  if (!validation.ok) {
    throw new AppError(validation.errors.join(" "), 409, "ROTATION_INVALID");
  }
}

async function currentCandidates(): Promise<RotationEmployee[]> {
  const employees = await prisma.employee.findMany({ orderBy: { rotationOrder: "asc" } });
  return employees.map(toRotationCandidate);
}

export async function createEmployee(input: EmployeeInput): Promise<Employee> {
  const [maxOrder, candidates] = await Promise.all([
    prisma.employee.aggregate({ _max: { rotationOrder: true } }),
    currentCandidates(),
  ]);

  const rotationOrder = (maxOrder._max.rotationOrder ?? 0) + 1;
  const candidate: RotationEmployee = {
    id: "new",
    name: input.name,
    shortName: input.shortName,
    sector: input.sector,
    color: input.color,
    rotationOrder,
    active: input.active,
  };

  await assertCandidateRotation([...candidates, candidate]);

  const employee = await prisma.employee.create({
    data: {
      name: input.name,
      shortName: input.shortName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      sector: input.sector,
      color: input.color,
      notes: input.notes ?? null,
      active: input.active,
      rotationOrder,
    },
  });

  await regenerateFutureRotation(startOfWeekISO(todayISO()));
  return employee;
}

export async function updateEmployee(id: string, input: EmployeeInput): Promise<Employee> {
  const existing = await getEmployeeById(id);
  const candidates = await currentCandidates();

  const updatedCandidate: RotationEmployee = {
    id: existing.id,
    name: input.name,
    shortName: input.shortName,
    sector: input.sector,
    color: input.color,
    rotationOrder: existing.rotationOrder,
    active: input.active,
  };

  const nextCandidates = candidates.map((candidate) =>
    candidate.id === id ? updatedCandidate : candidate,
  );
  await assertCandidateRotation(nextCandidates);

  const settings = await getSettingsOrNull();
  if (settings?.anchorEmployeeId === id && !input.active) {
    throw new AppError(
      "Este técnico é a âncora do rodízio. Escolha outro âncora antes de desativá-lo.",
      409,
      "ANCHOR_IN_USE",
    );
  }

  const employee = await prisma.employee.update({
    where: { id },
    data: {
      name: input.name,
      shortName: input.shortName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      sector: input.sector,
      color: input.color,
      notes: input.notes ?? null,
      active: input.active,
    },
  });

  await regenerateFutureRotation(startOfWeekISO(todayISO()));
  return employee;
}

export async function archiveEmployee(id: string): Promise<Employee> {
  const employee = await getEmployeeById(id);
  if (!employee.active) return employee;

  const settings = await getSettingsOrNull();
  if (settings?.anchorEmployeeId === id) {
    throw new AppError(
      "Este técnico é a âncora do rodízio. Escolha outro âncora antes de desativá-lo.",
      409,
      "ANCHOR_IN_USE",
    );
  }

  const activeCount = await prisma.employee.count({ where: { active: true } });
  if (activeCount <= 1) {
    throw new AppError("É necessário manter pelo menos um técnico ativo.", 409, "LAST_EMPLOYEE");
  }

  const candidates = await getRotationEmployees();
  const nextCandidates = candidates.map((candidate) =>
    candidate.id === id ? { ...candidate, active: false } : candidate,
  );
  await assertCandidateRotation(nextCandidates);

  const updated = await prisma.employee.update({
    where: { id },
    data: { active: false },
  });

  await regenerateFutureRotation(startOfWeekISO(todayISO()));
  return updated;
}

export async function reactivateEmployee(id: string): Promise<Employee> {
  const employee = await getEmployeeById(id);
  if (employee.active) return employee;

  const candidates = await currentCandidates();
  const nextCandidates = candidates.map((candidate) =>
    candidate.id === id ? { ...candidate, active: true } : candidate,
  );
  await assertCandidateRotation(nextCandidates);

  const updated = await prisma.employee.update({
    where: { id },
    data: { active: true },
  });

  await regenerateFutureRotation(startOfWeekISO(todayISO()));
  return updated;
}

/**
 * Move o técnico uma posição para cima/baixo no rodízio, preservando a regra
 * de alternância de setores.
 */
export async function moveEmployee(id: string, direction: "up" | "down"): Promise<void> {
  const employees = await prisma.employee.findMany({ orderBy: { rotationOrder: "asc" } });
  const index = employees.findIndex((employee) => employee.id === id);
  if (index < 0) throw new NotFoundError("Técnico não encontrado.");

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= employees.length) return;

  const current = employees[index] as Employee;
  const target = employees[targetIndex] as Employee;

  const reordered = employees.map((employee) => {
    if (employee.id === current.id) {
      return { ...toRotationCandidate(employee), rotationOrder: target.rotationOrder };
    }
    if (employee.id === target.id) {
      return { ...toRotationCandidate(employee), rotationOrder: current.rotationOrder };
    }
    return toRotationCandidate(employee);
  });

  await assertCandidateRotation(reordered);

  const tempOrder = Math.min(...employees.map((employee) => employee.rotationOrder)) - 1000;

  await prisma.$transaction([
    prisma.employee.update({ where: { id: current.id }, data: { rotationOrder: tempOrder } }),
    prisma.employee.update({
      where: { id: target.id },
      data: { rotationOrder: current.rotationOrder },
    }),
    prisma.employee.update({
      where: { id: current.id },
      data: { rotationOrder: target.rotationOrder },
    }),
  ]);

  await regenerateFutureRotation(startOfWeekISO(todayISO()));
}

export async function countEmployeesBySector(): Promise<{ sector: string; total: number }[]> {
  const grouped = await prisma.employee.groupBy({
    by: ["sector"],
    where: { active: true },
    _count: { _all: true },
  });

  return grouped.map((row) => ({ sector: row.sector, total: row._count._all }));
}
