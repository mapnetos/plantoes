import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { SCHEDULE_PRESETS, WEEKDAY_KEYS } from "../config/schedules";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import {
  createSchedule,
  deleteSchedule,
  formValuesFromBody,
  formValuesFromSchedule,
  getDefaultSchedule,
  getScheduleById,
  listSchedules,
  parseScheduleForm,
  setDefaultSchedule,
  updateSchedule,
  weekdayRows,
  type ScheduleFormValues,
} from "../services/workSchedule.service";

function emptyValues(): ScheduleFormValues {
  return {
    name: "",
    description: "",
    isDefault: false,
    active: true,
    weekdays: Object.fromEntries(WEEKDAY_KEYS.map((key) => [key, []])),
    holidays: [],
  };
}

async function renderPage(
  res: Response,
  options: {
    status?: number;
    values: ScheduleFormValues;
    editingId?: string;
    formError?: string;
  },
): Promise<void> {
  const schedules = await listSchedules();
  const defaultSchedule = await getDefaultSchedule();
  const editing = options.editingId ? await getScheduleById(options.editingId) : null;

  res.status(options.status ?? 200).render("schedules/index", {
    title: "Escalas de horário",
    activeTab: "escalas",
    schedules,
    defaultSchedule,
    presets: SCHEDULE_PRESETS,
    editing,
    editingId: options.editingId ?? "",
    values: options.values,
    weekdayRows: weekdayRows({
      weekdays: Object.fromEntries(
        WEEKDAY_KEYS.map((key) => [key, options.values.weekdays[key] ?? []]),
      ),
      holidays: options.values.holidays,
    }),
    formError: options.formError ?? null,
  });
}

export async function index(req: Request, res: Response): Promise<void> {
  const editingId = typeof req.query.editar === "string" ? req.query.editar : "";
  const schedules = await listSchedules();
  const editing = editingId ? await getScheduleById(editingId) : null;

  let values: ScheduleFormValues;
  if (editing) {
    values = formValuesFromSchedule(editing);
  } else if (schedules.length === 0) {
    values = formValuesFromSchedule(null);
    values.name = "Plantão estendido (real)";
    values.description =
      "Seg–sex 10–20 com 2h de almoço; sábado 8–12 e 15–17; domingo/feriado 8–12.";
    values.isDefault = true;
  } else {
    values = emptyValues();
  }

  await renderPage(res, { values, editingId: editing?.id });
}

export async function create(req: Request, res: Response): Promise<void> {
  try {
    const input = parseScheduleForm(req.body);
    const schedule = await createSchedule(input);
    await recordAudit(req, {
      action: "WORK_SCHEDULE_CREATED",
      entity: "WorkSchedule",
      entityId: schedule.id,
      details: { name: schedule.name, isDefault: schedule.isDefault },
    });
    setFlash(req, "success", `Escala ${schedule.name} criada.`);
    res.redirect("/plantoes/escalas");
  } catch (error) {
    if (error instanceof AppError) {
      await renderPage(res, {
        status: error.statusCode,
        values: formValuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await renderPage(res, {
        status: 409,
        values: formValuesFromBody(req.body),
        formError: "Já existe uma escala com este nome.",
      });
      return;
    }
    throw error;
  }
}

export async function update(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  try {
    const input = parseScheduleForm(req.body);
    const schedule = await updateSchedule(id, input);
    await recordAudit(req, {
      action: "WORK_SCHEDULE_UPDATED",
      entity: "WorkSchedule",
      entityId: schedule.id,
      details: { name: schedule.name, isDefault: schedule.isDefault },
    });
    setFlash(req, "success", `Escala ${schedule.name} atualizada.`);
    res.redirect("/plantoes/escalas");
  } catch (error) {
    if (error instanceof AppError) {
      await renderPage(res, {
        status: error.statusCode,
        values: formValuesFromBody(req.body),
        editingId: id,
        formError: error.message,
      });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      await renderPage(res, {
        status: 409,
        values: formValuesFromBody(req.body),
        editingId: id,
        formError: "Já existe uma escala com este nome.",
      });
      return;
    }
    throw error;
  }
}

export async function markDefault(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  await setDefaultSchedule(id);
  const schedule = await getScheduleById(id);
  await recordAudit(req, {
    action: "WORK_SCHEDULE_SET_DEFAULT",
    entity: "WorkSchedule",
    entityId: id,
    details: { name: schedule?.name ?? null },
  });
  setFlash(req, "success", `Escala ${schedule?.name ?? ""} definida como padrão.`);
  res.redirect("/plantoes/escalas");
}

export async function remove(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  try {
    const schedule = await getScheduleById(id);
    await deleteSchedule(id);
    await recordAudit(req, {
      action: "WORK_SCHEDULE_DELETED",
      entity: "WorkSchedule",
      entityId: id,
      details: { name: schedule?.name ?? null },
    });
    setFlash(req, "success", "Escala excluída.");
  } catch (error) {
    setFlash(
      req,
      "error",
      error instanceof AppError ? error.message : "Não foi possível excluir a escala.",
    );
  }
  res.redirect("/plantoes/escalas");
}
