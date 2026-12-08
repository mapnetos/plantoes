import type { Request, Response } from "express";
import { Prisma, type Employee } from "@prisma/client";
import { COLOR_PALETTE } from "../config/constants";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import { employeeSchema, formatZodErrors } from "../lib/validation";
import {
  archiveEmployee,
  countEmployeesBySector,
  createEmployee,
  getEmployeeById,
  listEmployees,
  moveEmployee,
  reactivateEmployee,
  updateEmployee,
} from "../services/employee.service";
import { getRotationEmployees, getSettingsOrNull } from "../services/settings.service";
import { validateRotation } from "../services/rotation.service";
import { formCheckbox, formString } from "./helpers";

interface EmployeeFormValues {
  name: string;
  shortName: string;
  email: string;
  phone: string;
  sector: string;
  color: string;
  notes: string;
  active: boolean;
  rotationOrder?: number;
}

function valuesFromEmployee(employee: Employee): EmployeeFormValues {
  return {
    name: employee.name,
    shortName: employee.shortName,
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    sector: employee.sector,
    color: employee.color,
    notes: employee.notes ?? "",
    active: employee.active,
    rotationOrder: employee.rotationOrder,
  };
}

function valuesFromBody(body: Record<string, unknown>): EmployeeFormValues {
  return {
    name: formString(body, "name"),
    shortName: formString(body, "shortName"),
    email: formString(body, "email"),
    phone: formString(body, "phone"),
    sector: formString(body, "sector"),
    color: formString(body, "color", COLOR_PALETTE[0]),
    notes: formString(body, "notes"),
    active: formCheckbox(body, "active"),
  };
}

function renderForm(
  res: Response,
  options: {
    status?: number;
    mode: "create" | "edit";
    values: EmployeeFormValues;
    fieldErrors?: Record<string, string>;
    formError?: string;
    employeeId?: string;
  },
): void {
  res.status(options.status ?? 200).render("employees/form", {
    title: options.mode === "create" ? "Novo técnico" : "Editar técnico",
    mode: options.mode,
    values: options.values,
    fieldErrors: options.fieldErrors ?? {},
    formError: options.formError ?? null,
    employeeId: options.employeeId,
    action:
      options.mode === "create" ? "/funcionarios" : `/funcionarios/${options.employeeId ?? ""}`,
    colorPalette: COLOR_PALETTE,
  });
}

export async function index(req: Request, res: Response): Promise<void> {
  const [employees, settings, rotationEmployees, sectors] = await Promise.all([
    listEmployees(true),
    getSettingsOrNull(),
    getRotationEmployees(),
    countEmployeesBySector(),
  ]);

  const validation = validateRotation(rotationEmployees, settings?.avoidSameSector ?? true);
  const nextOrder =
    employees.reduce((max, employee) => Math.max(max, employee.rotationOrder), 0) + 1;

  res.render("employees/index", {
    title: "Técnicos",
    employees,
    activeCount: employees.filter((employee) => employee.active).length,
    inactiveCount: employees.filter((employee) => !employee.active).length,
    settings,
    validation,
    sectors,
    nextOrder,
  });
}

export async function newForm(_req: Request, res: Response): Promise<void> {
  const employees = await listEmployees(true);
  const nextOrder =
    employees.reduce((max, employee) => Math.max(max, employee.rotationOrder), 0) + 1;

  renderForm(res, {
    mode: "create",
    values: {
      name: "",
      shortName: "",
      email: "",
      phone: "",
      sector: "",
      color: COLOR_PALETTE[(nextOrder - 1) % COLOR_PALETTE.length] as string,
      notes: "",
      active: true,
      rotationOrder: nextOrder,
    },
  });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = employeeSchema.safeParse(req.body);
  if (!parsed.success) {
    renderForm(res, {
      status: 422,
      mode: "create",
      values: valuesFromBody(req.body),
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const employee = await createEmployee(parsed.data);
    await recordAudit(req, {
      action: "EMPLOYEE_CREATED",
      entity: "Employee",
      entityId: employee.id,
      details: {
        name: employee.name,
        sector: employee.sector,
        rotationOrder: employee.rotationOrder,
      },
    });
    setFlash(req, "success", `Técnico ${employee.name} cadastrado com sucesso.`);
    res.redirect("/funcionarios");
  } catch (error) {
    if (error instanceof AppError) {
      renderForm(res, {
        status: error.statusCode,
        mode: "create",
        values: valuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      renderForm(res, {
        status: 409,
        mode: "create",
        values: valuesFromBody(req.body),
        fieldErrors: { email: "Este e-mail já está cadastrado para outro técnico." },
        formError: "Verifique o e-mail informado.",
      });
      return;
    }
    throw error;
  }
}

export async function editForm(req: Request, res: Response): Promise<void> {
  const employee = await getEmployeeById(req.params.id as string);
  renderForm(res, {
    mode: "edit",
    employeeId: employee.id,
    values: valuesFromEmployee(employee),
  });
}

export async function update(req: Request, res: Response): Promise<void> {
  const employeeId = req.params.id as string;
  const parsed = employeeSchema.safeParse(req.body);
  if (!parsed.success) {
    renderForm(res, {
      status: 422,
      mode: "edit",
      employeeId,
      values: valuesFromBody(req.body),
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const employee = await updateEmployee(employeeId, parsed.data);
    await recordAudit(req, {
      action: "EMPLOYEE_UPDATED",
      entity: "Employee",
      entityId: employee.id,
      details: { name: employee.name, sector: employee.sector, active: employee.active },
    });
    setFlash(req, "success", `Cadastro de ${employee.name} atualizado.`);
    res.redirect("/funcionarios");
  } catch (error) {
    if (error instanceof AppError) {
      renderForm(res, {
        status: error.statusCode,
        mode: "edit",
        employeeId,
        values: valuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      renderForm(res, {
        status: 409,
        mode: "edit",
        employeeId,
        values: valuesFromBody(req.body),
        fieldErrors: { email: "Este e-mail já está cadastrado para outro técnico." },
        formError: "Verifique o e-mail informado.",
      });
      return;
    }
    throw error;
  }
}

export async function archive(req: Request, res: Response): Promise<void> {
  const employeeId = req.params.id as string;
  try {
    const employee = await archiveEmployee(employeeId);
    await recordAudit(req, {
      action: "EMPLOYEE_ARCHIVED",
      entity: "Employee",
      entityId: employee.id,
      details: { name: employee.name },
    });
    setFlash(req, "warning", `${employee.name} foi desativado no rodízio.`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }
  res.redirect("/funcionarios");
}

export async function reactivate(req: Request, res: Response): Promise<void> {
  const employeeId = req.params.id as string;
  try {
    const employee = await reactivateEmployee(employeeId);
    await recordAudit(req, {
      action: "EMPLOYEE_REACTIVATED",
      entity: "Employee",
      entityId: employee.id,
      details: { name: employee.name },
    });
    setFlash(req, "success", `${employee.name} foi reativado no rodízio.`);
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }
  res.redirect("/funcionarios");
}

export async function move(req: Request, res: Response): Promise<void> {
  const employeeId = req.params.id as string;
  const direction =
    req.body.direction === "up" ? "up" : req.body.direction === "down" ? "down" : null;

  if (!direction) {
    setFlash(req, "error", "Direção de movimentação inválida.");
    res.redirect("/funcionarios");
    return;
  }

  try {
    await moveEmployee(employeeId, direction);
    await recordAudit(req, {
      action: "EMPLOYEE_MOVED",
      entity: "Employee",
      entityId: employeeId,
      details: { direction },
    });
    setFlash(req, "success", "Ordem do rodízio atualizada.");
  } catch (error) {
    if (error instanceof AppError) {
      setFlash(req, "error", error.message);
    } else {
      throw error;
    }
  }

  res.redirect("/funcionarios");
}
