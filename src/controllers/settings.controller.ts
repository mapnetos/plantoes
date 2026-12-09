import type { Request, Response } from "express";
import type { AdGroupRule, Settings } from "@prisma/client";
import { env } from "../config/env";
import { recordAudit } from "../lib/audit";
import { AppError } from "../lib/errors";
import { setFlash } from "../lib/flash";
import { decryptSecret, encryptSecret } from "../lib/secrets";
import { generatePublicToken } from "../lib/tokens";
import {
  adGroupRuleSchema,
  adSettingsSchema,
  formatZodErrors,
  settingsSchema,
} from "../lib/validation";
import { prisma } from "../lib/prisma";
import {
  ensureSettings,
  getRotationEmployees,
  getSettingsOrNull,
  invalidateBrandingCache,
  saveSettings,
} from "../services/settings.service";
import { validateRotation } from "../services/rotation.service";
import { startOfWeekISO, todayISO } from "../lib/dates";
import { regenerateFutureRotation } from "../services/schedule.service";
import { listSchedules } from "../services/workSchedule.service";
import {
  importAdUsers,
  listAdGroupRules,
  testAdConnection,
  type AdConfig,
} from "../services/ad.service";
import { formCheckbox, formString } from "./helpers";

interface SettingsFormValues {
  companyName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
  themePreset: string;
  anchorDate: string;
  anchorEmployeeId: string;
  handoffTime: string;
  handoffWeekday: number;
  avoidSameSector: boolean;
  publicCalendarEnabled: boolean;
}

interface AdFormValues {
  adEnabled: boolean;
  adUrl: string;
  adBaseDn: string;
  adBindDn: string;
  adUserDnTemplate: string;
  adLoginDomain: string;
  adUserFilter: string;
  adDefaultRole: string;
  hasBindPassword: boolean;
}

function valuesFromSettings(settings: Settings | null): SettingsFormValues {
  if (!settings) {
    return {
      companyName: env.COMPANY_NAME,
      logoUrl: "",
      primaryColor: "#0f766e",
      accentColor: "#14b8a6",
      sidebarColor: "#0b1f2a",
      themePreset: "teal",
      anchorDate: startOfWeekISO(todayISO()),
      anchorEmployeeId: "",
      handoffTime: "10:00",
      handoffWeekday: 1,
      avoidSameSector: true,
      publicCalendarEnabled: false,
    };
  }

  return {
    companyName: settings.companyName,
    logoUrl: settings.logoUrl ?? "",
    primaryColor: settings.primaryColor,
    accentColor: settings.accentColor,
    sidebarColor: settings.sidebarColor,
    themePreset: settings.themePreset,
    anchorDate: settings.anchorDate.toISOString().slice(0, 10),
    anchorEmployeeId: settings.anchorEmployeeId,
    handoffTime: settings.handoffTime,
    handoffWeekday: settings.handoffWeekday,
    avoidSameSector: settings.avoidSameSector,
    publicCalendarEnabled: settings.publicCalendarEnabled,
  };
}

function valuesFromBody(body: Record<string, unknown>): SettingsFormValues {
  return {
    companyName: formString(body, "companyName"),
    logoUrl: formString(body, "logoUrl"),
    primaryColor: formString(body, "primaryColor", "#0f766e"),
    accentColor: formString(body, "accentColor", "#14b8a6"),
    sidebarColor: formString(body, "sidebarColor", "#0b1f2a"),
    themePreset: formString(body, "themePreset", "custom"),
    anchorDate: formString(body, "anchorDate"),
    anchorEmployeeId: formString(body, "anchorEmployeeId"),
    handoffTime: formString(body, "handoffTime", "10:00"),
    handoffWeekday: Number.parseInt(formString(body, "handoffWeekday", "1"), 10) || 0,
    avoidSameSector: formCheckbox(body, "avoidSameSector"),
    publicCalendarEnabled: formCheckbox(body, "publicCalendarEnabled"),
  };
}

function adValuesFromSettings(settings: Settings | null): AdFormValues {
  return {
    adEnabled: settings?.adEnabled ?? false,
    adUrl: settings?.adUrl ?? env.AD_URL ?? "",
    adBaseDn: settings?.adBaseDn ?? env.AD_BASE_DN ?? "",
    adBindDn: settings?.adBindDn ?? env.AD_BIND_DN ?? "",
    adUserDnTemplate: settings?.adUserDnTemplate ?? env.AD_USER_DN_TEMPLATE ?? "",
    adLoginDomain: settings?.adLoginDomain ?? env.AD_LOGIN_DOMAIN ?? "",
    adUserFilter: settings?.adUserFilter ?? env.AD_USER_FILTER ?? "",
    adDefaultRole: settings?.adDefaultRole ?? "VIEWER",
    hasBindPassword: Boolean(settings?.adBindPasswordEnc || env.AD_BIND_PASSWORD),
  };
}

/**
 * Monta a configuração do AD a partir dos campos do formulário, sem persistir.
 * Permite testar/importar com os valores digitados mesmo antes de salvar.
 */
async function adConfigFromBody(body: Record<string, unknown>): Promise<AdConfig> {
  const parsed = adSettingsSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError(
      Object.values(formatZodErrors(parsed.error))[0] ?? "Revise os dados do Active Directory.",
      422,
      "INVALID_AD_SETTINGS",
    );
  }

  const existing = await ensureSettings();
  const bindPassword =
    parsed.data.adBindPassword ||
    decryptSecret(existing?.adBindPasswordEnc) ||
    env.AD_BIND_PASSWORD ||
    "";

  return {
    enabled: parsed.data.adEnabled,
    url: parsed.data.adUrl ?? "",
    baseDn: parsed.data.adBaseDn ?? "",
    bindDn: parsed.data.adBindDn ?? "",
    bindPassword,
    userDnTemplate: parsed.data.adUserDnTemplate ?? "",
    loginDomain: parsed.data.adLoginDomain ?? "",
    userFilter:
      parsed.data.adUserFilter ??
      env.AD_USER_FILTER ??
      "(&(objectCategory=person)(objectClass=user))",
    defaultRole: parsed.data.adDefaultRole,
  };
}

async function renderSettings(
  res: Response,
  options: {
    status?: number;
    values: SettingsFormValues;
    fieldErrors?: Record<string, string>;
    formError?: string;
    adValues?: AdFormValues;
    adErrors?: Record<string, string>;
    adError?: string;
    adRules?: AdGroupRule[];
  },
): Promise<void> {
  const [settings, employees, schedules, adRules] = await Promise.all([
    getSettingsOrNull(),
    getRotationEmployees(),
    listSchedules(),
    listAdGroupRules().catch(() => []),
  ]);

  const activeEmployees = employees.filter((employee) => employee.active);
  const validation = validateRotation(employees, settings?.avoidSameSector ?? true);

  res.status(options.status ?? 200).render("settings/index", {
    title: "Configurações",
    settings,
    employees,
    activeEmployees,
    schedules,
    validation,
    values: options.values,
    fieldErrors: options.fieldErrors ?? {},
    formError: options.formError ?? null,
    adValues: options.adValues ?? adValuesFromSettings(settings),
    adErrors: options.adErrors ?? {},
    adError: options.adError ?? null,
    adRules: options.adRules ?? adRules,
    activeTab: "geral",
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
        handoffWeekday: parsed.data.handoffWeekday,
        avoidSameSector: parsed.data.avoidSameSector,
        themePreset: parsed.data.themePreset,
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

export async function updateAd(req: Request, res: Response): Promise<void> {
  const parsed = adSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    const settings = await getSettingsOrNull();
    await renderSettings(res, {
      status: 422,
      values: valuesFromSettings(settings),
      adValues: adValuesFromSettings(settings),
      adErrors: formatZodErrors(parsed.error),
    });
    return;
  }

  try {
    const existing = await ensureSettings();
    if (!existing) {
      throw new AppError(
        "Cadastre ao menos um técnico ativo antes de configurar o Active Directory.",
        409,
        "NO_SETTINGS",
      );
    }
    const passwordEnc = parsed.data.adBindPassword
      ? encryptSecret(parsed.data.adBindPassword)
      : (existing.adBindPasswordEnc ?? null);

    await prisma.settings.update({
      where: { id: 1 },
      data: {
        adEnabled: parsed.data.adEnabled,
        adUrl: parsed.data.adUrl ?? null,
        adBaseDn: parsed.data.adBaseDn ?? null,
        adBindDn: parsed.data.adBindDn ?? null,
        adBindPasswordEnc: passwordEnc,
        adUserDnTemplate: parsed.data.adUserDnTemplate ?? null,
        adLoginDomain: parsed.data.adLoginDomain ?? null,
        adUserFilter: parsed.data.adUserFilter ?? null,
        adDefaultRole: parsed.data.adDefaultRole,
      },
    });

    invalidateBrandingCache();
    await recordAudit(req, {
      action: "AD_SETTINGS_UPDATED",
      entity: "Settings",
      entityId: "1",
      details: {
        enabled: parsed.data.adEnabled,
        url: parsed.data.adUrl ?? null,
        baseDn: parsed.data.adBaseDn ?? null,
        bindDn: parsed.data.adBindDn ?? null,
        defaultRole: parsed.data.adDefaultRole,
        passwordChanged: Boolean(parsed.data.adBindPassword),
      },
    });

    setFlash(req, "success", "Configuração do Active Directory salva.");
    res.redirect("/configuracoes#active-directory");
  } catch (error) {
    if (error instanceof AppError) {
      const settings = await getSettingsOrNull();
      await renderSettings(res, {
        status: error.statusCode,
        values: valuesFromSettings(settings),
        adValues: adValuesFromSettings(settings),
        adError: error.message,
      });
      return;
    }
    throw error;
  }
}

export async function testAd(req: Request, res: Response): Promise<void> {
  try {
    const config = await adConfigFromBody(req.body);
    const result = await testAdConnection(config);
    setFlash(req, "success", result.message);
  } catch (error) {
    setFlash(
      req,
      "error",
      error instanceof AppError ? error.message : "Não foi possível testar a conexão com o AD.",
    );
  }
  res.redirect("/configuracoes#active-directory");
}

export async function importAd(req: Request, res: Response): Promise<void> {
  try {
    const config = await adConfigFromBody(req.body);
    const result = await importAdUsers(config);
    const warning = result.warnings.slice(0, 3).join(" ");
    setFlash(
      req,
      result.warnings.length > 0 ? "warning" : "success",
      `Importação concluída: ${result.created} criado(s), ${result.updated} atualizado(s), ${result.deactivated} desativado(s), ${result.skipped} ignorado(s).${warning ? ` ${warning}` : ""}`,
    );
    await recordAudit(req, {
      action: "AD_USERS_IMPORTED",
      entity: "User",
      details: {
        created: result.created,
        updated: result.updated,
        deactivated: result.deactivated,
        skipped: result.skipped,
        warnings: result.warnings,
      },
    });
  } catch (error) {
    setFlash(
      req,
      "error",
      error instanceof AppError ? error.message : "Não foi possível importar os usuários do AD.",
    );
  }
  res.redirect("/configuracoes#active-directory");
}

export async function regeneratePublicLink(req: Request, res: Response): Promise<void> {
  const settings = await ensureSettings();
  if (!settings) {
    throw new AppError(
      "Cadastre ao menos um técnico ativo antes de gerar o link público.",
      409,
      "NO_SETTINGS",
    );
  }

  const token = generatePublicToken();
  await prisma.settings.update({
    where: { id: 1 },
    data: { publicCalendarToken: token },
  });

  await recordAudit(req, {
    action: "PUBLIC_LINK_REGENERATED",
    entity: "Settings",
    entityId: "1",
  });

  setFlash(req, "success", "Novo link público gerado. O link anterior deixou de funcionar.");
  res.redirect("/configuracoes#public-page");
}

export async function createAdGroupRule(req: Request, res: Response): Promise<void> {
  const parsed = adGroupRuleSchema.safeParse(req.body);
  if (!parsed.success) {
    setFlash(req, "error", formatZodErrors(parsed.error).groupName ?? "Revise os dados da regra.");
    res.redirect("/configuracoes#active-directory");
    return;
  }

  const existingRule = await prisma.adGroupRule.findFirst({
    where: { groupName: { equals: parsed.data.groupName, mode: "insensitive" } },
  });
  const rule = existingRule
    ? await prisma.adGroupRule.update({
        where: { id: existingRule.id },
        data: {
          groupName: parsed.data.groupName,
          role: parsed.data.role,
          priority: parsed.data.priority,
          active: parsed.data.active,
        },
      })
    : await prisma.adGroupRule.create({
        data: {
          groupName: parsed.data.groupName,
          role: parsed.data.role,
          priority: parsed.data.priority,
          active: parsed.data.active,
        },
      });

  await recordAudit(req, {
    action: "AD_GROUP_RULE_SAVED",
    entity: "AdGroupRule",
    entityId: rule.id,
    details: { groupName: rule.groupName, role: rule.role, priority: rule.priority },
  });

  setFlash(req, "success", `Regra do grupo ${rule.groupName} salva.`);
  res.redirect("/configuracoes#active-directory");
}

export async function deleteAdGroupRule(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const rule = await prisma.adGroupRule.findUnique({ where: { id } });
  if (!rule) {
    setFlash(req, "error", "Regra não encontrada.");
    res.redirect("/configuracoes#active-directory");
    return;
  }

  await prisma.adGroupRule.delete({ where: { id } });
  await recordAudit(req, {
    action: "AD_GROUP_RULE_DELETED",
    entity: "AdGroupRule",
    entityId: id,
    details: { groupName: rule.groupName, role: rule.role },
  });
  setFlash(req, "success", `Regra do grupo ${rule.groupName} removida.`);
  res.redirect("/configuracoes#active-directory");
}
