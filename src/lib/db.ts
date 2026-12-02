import { PrismaClient } from "@prisma/client";

// Geliştirmede hot reload her seferinde yeni bağlantı açmasın
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
