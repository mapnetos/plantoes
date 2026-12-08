import { PrismaClient } from "@prisma/client";
import { isProduction } from "../config/env";

declare global {
  var __plantoesPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__plantoesPrisma ??
  new PrismaClient({
    log: isProduction ? ["warn", "error"] : ["warn", "error"],
  });

if (!isProduction) {
  global.__plantoesPrisma = prisma;
}
