import type { Request } from "express";

export function getString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function getYear(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(getString(value), 10);
  if (!Number.isFinite(parsed) || parsed < 2000 || parsed > 2100) return fallback;
  return parsed;
}

export function getMonth(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(getString(value), 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 12) return fallback;
  return parsed;
}

export function getPage(value: unknown): number {
  const parsed = Number.parseInt(getString(value), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

/** Aceita apenas caminhos internos, evitando open redirect. */
export function safeReturnTo(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}

export function buildQuery(
  base: string,
  params: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${base}?${query}` : base;
}

export function formString(body: Record<string, unknown>, key: string, fallback = ""): string {
  const value = body[key];
  return typeof value === "string" ? value : fallback;
}

export function formCheckbox(body: Record<string, unknown>, key: string): boolean {
  const value = body[key];
  return value === "on" || value === "true" || value === "1" || value === true;
}

export function clientIp(req: Request): string | undefined {
  return req.ip || req.socket.remoteAddress || undefined;
}

export function parsePageSize(value: unknown, fallback = 25): number {
  const parsed = Number.parseInt(getString(value), 10);
  if (!Number.isFinite(parsed) || parsed < 10 || parsed > 100) return fallback;
  return parsed;
}
