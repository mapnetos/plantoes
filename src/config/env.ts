import "dotenv/config";
import { z } from "zod";

// O Node utiliza este fuso para new Date()/toLocaleString. As datas de escala
// continuam sendo tratadas como date-only em UTC.
if (!process.env.TZ) {
  process.env.TZ = process.env.APP_TIMEZONE || "America/Sao_Paulo";
}

const booleanFromEnv = z.union([z.boolean(), z.string()]).transform((value) => {
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
});

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string()
    .default("postgresql://plantoes:plantoes@localhost:5432/plantoes?schema=public"),
  SESSION_SECRET: z.string().default("dev-only-insecure-secret-change-me-please-32chars"),
  APP_NAME: z.string().min(1).max(80).default("Plantões"),
  COMPANY_NAME: z.string().min(1).max(120).default("Minha Empresa"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_TIMEZONE: z.string().min(1).default("America/Sao_Paulo"),
  TRUST_PROXY: z.string().default("1"),
  COOKIE_SECURE: booleanFromEnv.optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  ADMIN_EMAIL: z.string().email().default("admin@plantoes.local"),
  ADMIN_PASSWORD: z.string().min(12).default("TroqueEstaSenha!2026"),
  SEED_ANCHOR_DATE: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .default("2026-11-30"),
  // Integração opcional com Active Directory. Os valores podem ser definidos
  // aqui (bootstrap) ou pela tela Configurações > Active Directory.
  AD_URL: z.string().trim().optional(),
  AD_BASE_DN: z.string().trim().optional(),
  AD_BIND_DN: z.string().trim().optional(),
  AD_BIND_PASSWORD: z.string().optional(),
  AD_USER_DN_TEMPLATE: z.string().trim().optional(),
  AD_LOGIN_DOMAIN: z.string().trim().optional(),
  AD_USER_FILTER: z.string().trim().optional(),
  AD_SESSION_REVALIDATE_MINUTES: z.coerce.number().int().min(0).max(1440).default(5),
});

export type AppEnv = z.infer<typeof envSchema>;

/** Detecta valores de exemplo que não podem ir para produção. */
function looksLikePlaceholder(value: string): boolean {
  return /troque|change[-_ ]?me|substitua|example|exemplo/i.test(value);
}

function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Configuração de ambiente inválida:\n${issues}`);
  }

  const env = parsed.data;

  if (env.NODE_ENV === "production") {
    if (
      env.SESSION_SECRET.length < 32 ||
      env.SESSION_SECRET.startsWith("dev-only") ||
      looksLikePlaceholder(env.SESSION_SECRET)
    ) {
      throw new Error(
        "SESSION_SECRET inválido: use um segredo aleatório com pelo menos 32 caracteres em produção.",
      );
    }

    if (env.ADMIN_PASSWORD === "TroqueEstaSenha!2026" || looksLikePlaceholder(env.ADMIN_PASSWORD)) {
      throw new Error(
        "ADMIN_PASSWORD padrão ou de exemplo detectada. Defina uma senha inicial forte antes de iniciar em produção.",
      );
    }

    if (looksLikePlaceholder(env.DATABASE_URL)) {
      throw new Error(
        "DATABASE_URL contém um valor de exemplo. Defina a senha real do banco antes de iniciar em produção.",
      );
    }
  }

  return {
    ...env,
    COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === "production",
  };
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
