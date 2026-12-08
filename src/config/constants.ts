export const SESSION_COOKIE_NAME = "plantoes.sid";

export const ROLES = {
  ADMIN: "ADMIN",
  EDITOR: "EDITOR",
  VIEWER: "VIEWER",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<RoleName, string> = {
  ADMIN: "Administrador",
  EDITOR: "Editor",
  VIEWER: "Visualizador",
};

export const WEEKDAY_LABELS = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

export const MONTH_LABELS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export const COLOR_PALETTE = [
  "#0f766e",
  "#2563eb",
  "#b45309",
  "#7c3aed",
  "#be123c",
  "#047857",
  "#c2410c",
  "#1d4ed8",
  "#a21caf",
  "#4d7c0f",
  "#0e7490",
  "#9f1239",
] as const;

export const BRAND_PRESETS = [
  {
    id: "teal",
    name: "Verde plantão",
    primary: "#0f766e",
    accent: "#14b8a6",
    sidebar: "#0b1f2a",
  },
  {
    id: "blue",
    name: "Azul corporativo",
    primary: "#1d4ed8",
    accent: "#3b82f6",
    sidebar: "#0f1f3d",
  },
  {
    id: "violet",
    name: "Violeta",
    primary: "#6d28d9",
    accent: "#8b5cf6",
    sidebar: "#1e1238",
  },
  {
    id: "amber",
    name: "Âmbar",
    primary: "#b45309",
    accent: "#f59e0b",
    sidebar: "#2a1a08",
  },
  {
    id: "rose",
    name: "Vinho",
    primary: "#9f1239",
    accent: "#f43f5e",
    sidebar: "#2a0c18",
  },
  {
    id: "graphite",
    name: "Grafite",
    primary: "#334155",
    accent: "#64748b",
    sidebar: "#0f172a",
  },
] as const;

export const DEFAULT_BRAND = BRAND_PRESETS[0];

export const PASSWORD_MIN_LENGTH = 12;
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCK_MINUTES = 15;
export const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 horas
