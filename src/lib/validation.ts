import { z } from "zod";
import { PASSWORD_MIN_LENGTH } from "../config/constants";
import { isMondayISO, isValidISODate } from "./dates";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ required_error: `${label} é obrigatório.` })
    .trim()
    .min(min, `${label} deve ter pelo menos ${min} caracteres.`)
    .max(max, `${label} deve ter no máximo ${max} caracteres.`);

const optionalText = (max: number, label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max, `${label} deve ter no máximo ${max} caracteres.`).optional(),
  );

const optionalEmail = z.preprocess(
  emptyToUndefined,
  z.string().trim().email("Informe um e-mail válido.").max(160).optional(),
);

export const checkboxSchema = z.preprocess(
  (value) => value === true || value === "on" || value === "true" || value === "1",
  z.boolean(),
);

const passwordSchema = z
  .string({ required_error: "A senha é obrigatória." })
  .min(PASSWORD_MIN_LENGTH, `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .max(128, "A senha deve ter no máximo 128 caracteres.")
  .refine((value) => /[A-Za-zÀ-ÿ]/.test(value), "A senha deve conter pelo menos uma letra.")
  .refine((value) => /\d/.test(value), "A senha deve conter pelo menos um número.");

const colorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Informe uma cor no formato hexadecimal (#RRGGBB).");

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3, "Informe o e-mail ou usuário.")
    .max(160, "E-mail ou usuário muito longo.")
    .refine(
      (value) => value.includes("@") || /^[\\a-zA-Z0-9._-]+$/.test(value),
      "Informe um e-mail ou usuário válido.",
    ),
  password: z.string().min(1, "Informe a senha.").max(128),
});

export const employeeSchema = z.object({
  name: trimmed(2, 120, "Nome"),
  shortName: trimmed(1, 20, "Nome curto"),
  email: optionalEmail,
  phone: optionalText(40, "Telefone"),
  sector: trimmed(2, 80, "Setor"),
  color: colorSchema,
  notes: optionalText(500, "Observações"),
  active: checkboxSchema,
});

const logoDataSchema = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .max(600_000, "A logo é muito grande. Use uma imagem com no máximo 300 KB.")
    .regex(
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/,
      "Formato de logo inválido. Envie PNG, JPEG, WEBP ou GIF.",
    )
    .optional(),
);

const optionalUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .max(500)
    .url("Informe uma URL válida.")
    .refine((value) => /^https:\/\//i.test(value), "A URL da logo deve usar HTTPS.")
    .optional(),
);

export const settingsSchema = z.object({
  companyName: trimmed(1, 120, "Nome da empresa"),
  logoData: logoDataSchema,
  logoUrl: optionalUrl,
  removeLogo: checkboxSchema,
  primaryColor: colorSchema,
  accentColor: colorSchema,
  sidebarColor: colorSchema,
  themePreset: z.string().trim().max(40).default("custom"),
  anchorDate: z
    .string()
    .trim()
    .refine(isValidISODate, "Informe uma data válida.")
    .refine(isMondayISO, "A data âncora precisa ser uma segunda-feira."),
  anchorEmployeeId: z.string().min(1, "Selecione o técnico âncora."),
  handoffTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe o horário no formato HH:MM."),
  handoffWeekday: z.coerce
    .number()
    .int("Informe um dia da semana válido.")
    .min(0, "Informe um dia da semana válido.")
    .max(6, "Informe um dia da semana válido."),
  avoidSameSector: checkboxSchema,
  publicCalendarEnabled: checkboxSchema,
});

export const adSettingsSchema = z.object({
  adEnabled: checkboxSchema,
  adUrl: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .max(300)
      .refine((value) => /^ldaps?:\/\//i.test(value), "A URL deve começar com ldap:// ou ldaps://.")
      .optional(),
  ),
  adBaseDn: optionalText(300, "Base DN"),
  adBindDn: optionalText(300, "Usuário de bind"),
  adBindPassword: optionalText(200, "Senha de bind"),
  adUserDnTemplate: optionalText(300, "Template de DN"),
  adLoginDomain: optionalText(120, "Domínio de login"),
  adUserFilter: optionalText(500, "Filtro de usuários"),
  adDefaultRole: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
});

export const adGroupRuleSchema = z.object({
  groupName: trimmed(1, 200, "Grupo do AD"),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
  priority: z.coerce.number().int().min(0).max(999).default(0),
  active: checkboxSchema,
});

export const holidaySchema = z.object({
  date: z.string().trim().refine(isValidISODate, "Informe uma data válida."),
  name: trimmed(2, 160, "Nome do feriado"),
  type: trimmed(1, 60, "Tipo"),
  notes: optionalText(300, "Observações"),
});

export const assignmentOverrideSchema = z.object({
  employeeId: z.string().min(1, "Selecione um técnico."),
  notes: optionalText(300, "Observação"),
});

export const userCreateSchema = z.object({
  name: trimmed(2, 120, "Nome"),
  email: z.string().trim().email("Informe um e-mail válido.").max(160),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
  password: passwordSchema,
  active: checkboxSchema,
});

export const userUpdateSchema = z.object({
  name: trimmed(2, 120, "Nome"),
  email: z.string().trim().email("Informe um e-mail válido.").max(160),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
  active: checkboxSchema,
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe a senha atual.").max(128),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Confirme a nova senha.").max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "A confirmação não confere com a nova senha.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "A nova senha precisa ser diferente da senha atual.",
    path: ["newPassword"],
  });

export const passwordResetSchema = z.object({
  password: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type AdSettingsInput = z.infer<typeof adSettingsSchema>;
export type AdGroupRuleInput = z.infer<typeof adGroupRuleSchema>;
export type HolidayInput = z.infer<typeof holidaySchema>;
export type AssignmentOverrideInput = z.infer<typeof assignmentOverrideSchema>;
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

export type FieldErrors = Record<string, string>;

export function formatZodErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos.";
}
