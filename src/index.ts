// src/index.ts - Fixed version
import dotenv from "dotenv";
dotenv.config({ quiet: true });

import app from "./app.js";
import prisma from "./prisma.js";

const PORT = Number(process.env.PORT ?? 8000);

// Simplified startup without Ganache auto-start to avoid µWS issues
console.log("Starting Blockchain Voting System...");

// --- Graceful shutdown ---
const shutdown = async (signal: string) => {
  try {
    console.log(`\nReceived ${signal} - closing server...`);
    server?.close(async (err?: Error) => {
      if (err) {
        console.error("Error while closing server:", err);
        process.exit(1);
      }
      try {
        await prisma.$disconnect();
        console.log("Prisma disconnected, exiting.");
        process.exit(0);
      } catch (prismaErr) {
        console.error("Error during Prisma disconnect:", prismaErr);
        process.exit(1);
      }
    });
    setTimeout(() => {
      console.warn("Forcing shutdown.");
      process.exit(1);
    }, 10_000).unref();
  } catch (e) {
    console.error("Shutdown error", e);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception", err);
  shutdown("uncaughtException").catch(() => process.exit(1));
});

// --- Start Express Server ---
let server: import("http").Server;

(async () => {
  try {
    // Initialize blockchain service manually (commented out to avoid µWS issues)
    // await BlockchainService.init();
    // console.log("✅ Blockchain service initialized");

    // Start Express
    server = app.listen(PORT, () => {
      console.log(
        `🚀 Server listening on http://localhost:${PORT} (env=${process.env.NODE_ENV ?? "development"})`
      );
      console.log("📊 Note: Ganache blockchain will be initialized on first blockchain operation");
      console.log("🗳️ Voting system ready!");
      console.log("\n=== Access URLs ===");
      console.log(`Frontend: http://localhost:${PORT}`);
      console.log(`Health Check: http://localhost:${PORT}/health`);
      console.log(`Admin Panel: http://localhost:${PORT}/#admin`);
      console.log("==================\n");
    });
  } catch (err) {
    console.error("❌ Startup failed:", err);
    process.exit(1);
  }
})();

app.on("error", (err) => {
  console.error("Express error:", err);
  shutdown("Express error").catch(() => process.exit(1));
});