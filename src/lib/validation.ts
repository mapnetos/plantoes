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
  email: z.string().trim().email("Informe um e-mail válido."),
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

export const settingsSchema = z.object({
  companyName: trimmed(1, 120, "Nome da empresa"),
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
  avoidSameSector: checkboxSchema,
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
