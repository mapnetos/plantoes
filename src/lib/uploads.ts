import { AppError } from "./errors";

const ALLOWED_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export const MAX_LOGO_BYTES = 300 * 1024;

export interface ParsedLogo {
  mime: string;
  base64: string;
  bytes: number;
}

/** Valida o data URI recebido do formulário (upload client-side da logo). */
export function parseLogoDataUri(value: string): ParsedLogo {
  const match = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(value.trim());
  if (!match?.[1] || !match[2]) {
    throw new AppError(
      "Formato de logo inválido. Envie PNG, JPEG, WEBP ou GIF.",
      422,
      "INVALID_LOGO",
    );
  }

  const key = match[1].toLowerCase();
  const mime = ALLOWED_MIME[key];
  if (!mime) {
    throw new AppError("Formato de logo não suportado.", 422, "INVALID_LOGO");
  }

  const base64 = match[2].replace(/\s+/g, "");
  const bytes = Buffer.byteLength(base64, "base64");
  if (bytes > MAX_LOGO_BYTES) {
    throw new AppError(
      "A logo deve ter no máximo 300 KB. Reduza a imagem e tente novamente.",
      422,
      "LOGO_TOO_LARGE",
    );
  }

  return { mime, base64, bytes };
}
