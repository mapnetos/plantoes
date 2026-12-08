import type { AuditLog, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export interface AuditFilters {
  page: number;
  pageSize: number;
  action?: string;
  search?: string;
}

export interface AuditPage {
  logs: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listAuditLogs(filters: AuditFilters): Promise<AuditPage> {
  const page = Math.max(1, filters.page);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize));
  const where: Prisma.AuditLogWhereInput = {};

  if (filters.action) {
    where.action = filters.action;
  }

  if (filters.search) {
    const term = filters.search.trim();
    if (term) {
      where.OR = [
        { userEmail: { contains: term, mode: "insensitive" } },
        { action: { contains: term, mode: "insensitive" } },
        { entity: { contains: term, mode: "insensitive" } },
        { entityId: { contains: term, mode: "insensitive" } },
      ];
    }
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAuditActions(): Promise<string[]> {
  const actions = await prisma.auditLog.findMany({
    distinct: ["action"],
    select: { action: true },
    orderBy: { action: "asc" },
  });
  return actions.map((row) => row.action);
}
