// src/prisma.ts
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient({
    // optional logging - useful in development
    log: process.env.NODE_ENV === "production"
        ? []
        : ["query", "info", "warn", "error"],
});
export default prisma;
