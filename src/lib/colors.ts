const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value.trim());
}

export function normalizeHex(value: string, fallback = "#0f766e"): string {
  const trimmed = value.trim();
  return isHexColor(trimmed) ? trimmed.toLowerCase() : fallback;
}

function channels(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex).slice(1);
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
}

function toHex(channel: number): string {
  return Math.round(Math.max(0, Math.min(255, channel)))
    .toString(16)
    .padStart(2, "0");
}

/** Mistura duas cores hexadecimais. weight=0 devolve `from`; weight=1 devolve `to`. */
export function mixColor(from: string, to: string, weight: number): string {
  const a = channels(from);
  const b = channels(to);
  const w = Math.max(0, Math.min(1, weight));
  return `#${a.map((value, index) => toHex(value * (1 - w) + (b[index] ?? value) * w)).join("")}`;
}

export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastColor(hex: string): string {
  return luminance(hex) > 0.45 ? "#0b1f2a" : "#ffffff";
}

export interface BrandingColors {
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
}

/** Cores derivadas para os temas claro e escuro. */
export function brandingPalette(colors: BrandingColors) {
  const primary = normalizeHex(colors.primaryColor);
  const accent = normalizeHex(colors.accentColor, "#14b8a6");
  const sidebar = normalizeHex(colors.sidebarColor, "#0b1f2a");

  return {
    brand: primary,
    brandStrong: mixColor(primary, "#000000", 0.22),
    brandSoft: mixColor(primary, "#ffffff", 0.88),
    brandDark: mixColor(primary, "#ffffff", luminance(primary) < 0.28 ? 0.42 : 0.18),
    brandSoftDark: mixColor(primary, "#000000", 0.55),
    accent,
    accentSoft: mixColor(accent, "#ffffff", 0.85),
    sidebar,
    sidebarStrong: mixColor(sidebar, "#000000", 0.28),
    sidebarText: contrastColor(sidebar) === "#ffffff" ? "#e8f1f4" : "#142b36",
  };
}
