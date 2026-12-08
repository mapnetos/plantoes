import type { Request, Response } from "express";
import { prisma } from "../lib/prisma";

export async function healthz(_req: Request, res: Response): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: "degraded",
      database: "unavailable",
      timestamp: new Date().toISOString(),
    });
  }
}
