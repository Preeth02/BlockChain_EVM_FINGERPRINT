// src/index.ts
import dotenv from "dotenv";
dotenv.config();
import app from "./app.js";
import prisma from "./prisma.js";
import ganache from "ganache";
import { BlockchainService } from "./blockchain/blockChainService.js";
const PORT = Number(process.env.PORT ?? 8000);
const GANACHE_PORT = Number(process.env.GANACHE_PORT ?? 8545);
// --- Start Ganache programmatically ---
async function startGanache() {
    const server = ganache.server({
        logging: { quiet: false }, // set true if you want logs hidden
        wallet: { totalAccounts: 10, defaultBalance: 1000 },
        chain: { chainId: 1337 },
    });
    return new Promise((resolve, reject) => {
        server.listen(GANACHE_PORT, (err) => {
            if (err) {
                console.error("Ganache failed to start:", err);
                return reject(err);
            }
            console.log(`Ganache running on http://localhost:${GANACHE_PORT}`);
            resolve();
        });
    });
}
// --- Graceful shutdown ---
const shutdown = async (signal) => {
    try {
        console.log(`\nReceived ${signal} - closing server...`);
        server?.close(async (err) => {
            if (err) {
                console.error("Error while closing server:", err);
                process.exit(1);
            }
            try {
                await prisma.$disconnect();
                console.log("Prisma disconnected, exiting.");
                process.exit(0);
            }
            catch (prismaErr) {
                console.error("Error during Prisma disconnect:", prismaErr);
                process.exit(1);
            }
        });
        setTimeout(() => {
            console.warn("Forcing shutdown.");
            process.exit(1);
        }, 10000).unref();
    }
    catch (e) {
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
// --- Boot Ganache, Blockchain, then Express ---
let server;
(async () => {
    try {
        // 1. Start Ganache
        await startGanache();
        // 2. Init Blockchain service (connect Web3 + optionally deploy contract)
        await BlockchainService.init(`http://127.0.0.1:${GANACHE_PORT}`, process.env.CONTRACT_ADDRESS, // Optional: if you have an existing contract address
        "./artifacts/Voting.json" // Optional: ABI path (not used in current implementation)
        );
        console.log("Blockchain service initialized");
        // 3. Start Express
        server = app.listen(PORT, () => {
            console.log(`Server listening on http://localhost:${PORT} (env=${process.env.NODE_ENV ?? "development"})`);
        });
    }
    catch (err) {
        console.error("Startup failed:", err);
        process.exit(1);
    }
})();
app.on("error", (err) => {
    console.error("Express error:", err);
    shutdown("Express error").catch(() => process.exit(1));
});
