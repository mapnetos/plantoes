import type { Request } from "express";
import { prisma } from "./prisma";
import { logger } from "./logger";

export interface AuditInput {
  action: string;
  entity?: string;
  entityId?: string;
  details?: Record<string, unknown>;
  userEmail?: string;
}

function clientIp(req: Request): string | undefined {
  return req.ip || req.socket.remoteAddress || undefined;
}

/**
 * Registra uma ação sensível. A auditoria nunca deve derrubar a operação principal.
 */
export async function recordAudit(req: Request, input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.session.userId ?? null,
        userEmail: input.userEmail ?? req.currentUser?.email ?? null,
        action: input.action,
        entity: input.entity ?? null,
        entityId: input.entityId ?? null,
        details: input.details ? JSON.parse(JSON.stringify(input.details)) : undefined,
        ip: clientIp(req),
        userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
      },
    });
  } catch (error) {
    logger.error({ err: error, action: input.action }, "Falha ao registrar auditoria");
  }
}
