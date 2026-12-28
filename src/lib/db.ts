import { PrismaClient } from "@prisma/client";
import { isSheetOnlyMode } from "@/lib/config/app-mode";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

/** Outbound sheet-only: spreadsheet saja. DATABASE_URL sisa tidak mengaktifkan PostgreSQL. */
export function hasDatabase(): boolean {
  if (isSheetOnlyMode()) return false;
  return Boolean(process.env.DATABASE_URL?.trim());
}

function createDisabledPrisma(): PrismaClient {
  return new Proxy({} as PrismaClient, {
    get() {
      throw new Error(
        "PostgreSQL tidak dipakai. GBC Outbound Intelligence berjalan mode spreadsheet (SHEET_ONLY_MODE)."
      );
    },
  });
}

function createPrismaClient(): PrismaClient {
  if (!hasDatabase()) {
    return createDisabledPrisma();
  }
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production" && hasDatabase()) {
  globalForPrisma.prisma = prisma;
}
