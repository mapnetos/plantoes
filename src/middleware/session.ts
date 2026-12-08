import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "pg";
import { env } from "../config/env";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_MS } from "../config/constants";
import { isProduction } from "../config/env";

const PgSession = connectPgSimple(session);

function databaseUrlWithoutSchema(): string {
  try {
    const url = new URL(env.DATABASE_URL);
    url.searchParams.delete("schema");
    return url.toString();
  } catch {
    return env.DATABASE_URL;
  }
}

const pool = new Pool({
  connectionString: databaseUrlWithoutSchema(),
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  ssl:
    isProduction && env.DATABASE_URL.includes("sslmode=require")
      ? { rejectUnauthorized: true }
      : undefined,
});

pool.on("error", (error) => {
  // O logger é importado de forma tardia para evitar dependência circular.
  console.error("Erro inesperado no pool de sessões:", error.message);
});

export const sessionMiddleware = session({
  name: SESSION_COOKIE_NAME,
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  proxy: true,
  cookie: {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE_MS,
    path: "/",
  },
  store: new PgSession({
    pool,
    tableName: "user_sessions",
    createTableIfMissing: true,
    pruneSessionInterval: 60 * 60,
  }),
});

export { pool as sessionPool };
