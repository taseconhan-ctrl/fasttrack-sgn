import { PrismaClient } from "@prisma/client";

const shared = globalThis as typeof globalThis & { reviewDb?: PrismaClient };
export const db = shared.reviewDb ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") shared.reviewDb = db;
