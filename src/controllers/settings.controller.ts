import type { Request, Response } from "express";
import { env } from "../config/env";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import { formatZodErrors, settingsSchema } from "../lib/validation";
import {
  ensureSettings,
  getRotationEmployees,
  getSettingsOrNull,
  saveSettings,
} from "../services/settings.service";
import { validateRotation } from "../services/rotation.service";
import { startOfWeekISO, todayISO } from "../lib/dates";
import { regenerateFutureRotation } from "../services/schedule.service";
import { formCheckbox, formString } from "./helpers";

interface SettingsFormValues {
  companyName: string;
  anchorDate: string;
  anchorEmployeeId: string;
  handoffTime: string;
  avoidSameSector: boolean;
}

function valuesFromSettings(
  settings: Awaited<ReturnType<typeof getSettingsOrNull>>,
): SettingsFormValues {
  if (!settings) {
    return {
      companyName: env.COMPANY_NAME,
      anchorDate: startOfWeekISO(todayISO()),
      anchorEmployeeId: "",
      handoffTime: "12:00",
      avoidSameSector: true,
    };
  }

  return {
    companyName: settings.companyName,
    anchorDate: settings.anchorDate.toISOString().slice(0, 10),
    anchorEmployeeId: settings.anchorEmployeeId,
    handoffTime: settings.handoffTime,
    avoidSameSector: settings.avoidSameSector,
  };
}

function valuesFromBody(body: Record<string, unknown>): SettingsFormValues {
  return {
    companyName: formString(body, "companyName"),
    anchorDate: formString(body, "anchorDate"),
    anchorEmployeeId: formString(body, "anchorEmployeeId"),
    handoffTime: formString(body, "handoffTime", "12:00"),
    avoidSameSector: formCheckbox(body, "avoidSameSector"),
  };
}

async function renderSettings(
  res: Response,
  options: {
    status?: number;
    values: SettingsFormValues;
    fieldErrors?: Record<string, string>;
    formError?: string;
  },
): Promise<void> {
  const [settings, employees] = await Promise.all([getSettingsOrNull(), getRotationEmployees()]);

  const activeEmployees = employees.filter((employee) => employee.active);
  const validation = validateRotation(employees, settings?.avoidSameSector ?? true);

  res.status(options.status ?? 200).render("settings/index", {
    title: "Configurações",
    settings,
    employees,
    activeEmployees,
    validation,
    values: options.values,
    fieldErrors: options.fieldErrors ?? {},
    formError: options.formError ?? null,
  });
}

export async function show(_req: Request, res: Response): Promise<void> {
  await ensureSettings();
  const settings = await getSettingsOrNull();
  await renderSettings(res, { values: valuesFromSettings(settings) });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    await renderSettings(res, {
      status: 422,
      values: valuesFromBody(req.body),
      fieldErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const settings = await saveSettings(parsed.data);
    await regenerateFutureRotation(startOfWeekISO(todayISO()));

    await recordAudit(req, {
      action: "SETTINGS_UPDATED",
      entity: "Settings",
      entityId: "1",
      details: {
        companyName: settings.companyName,
        anchorDate: parsed.data.anchorDate,
        anchorEmployeeId: parsed.data.anchorEmployeeId,
        handoffTime: parsed.data.handoffTime,
        avoidSameSector: parsed.data.avoidSameSector,
      },
    });

    setFlash(
      req,
      "success",
      "Configurações salvas. As semanas futuras automáticas serão recalculadas.",
    );
    res.redirect("/configuracoes");
  } catch (error) {
    if (error instanceof AppError) {
      await renderSettings(res, {
        status: error.statusCode,
        values: valuesFromBody(req.body),
        formError: error.message,
      });
      return;
    }
    throw error;
  }
}
