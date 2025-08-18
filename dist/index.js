// src/index.ts
import dotenv from 'dotenv';
dotenv.config();
import app from './app.js'; // Import the Express app
import prisma from './prisma.js';
const PORT = Number(process.env.PORT ?? 8000);
const server = app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT} (env=${process.env.NODE_ENV ?? 'development'})`);
});
// Graceful shutdown: close server and Prisma client on signals
const shutdown = async (signal) => {
    try {
        console.log(`\nReceived ${signal} - closing server...`);
        server.close(async (err) => {
            if (err) {
                console.error('Error while closing server:', err);
                process.exit(1);
            }
            try {
                await prisma.$disconnect();
                console.log('Prisma disconnected, exiting.');
                process.exit(0);
            }
            catch (prismaErr) {
                console.error('Error during Prisma disconnect:', prismaErr);
                process.exit(1);
            }
        });
        // fallback: force exit after 10s
        setTimeout(() => {
            console.warn('Forcing shutdown.');
            process.exit(1);
        }, 10000).unref();
    }
    catch (e) {
        console.error('Shutdown error', e);
        process.exit(1);
    }
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
    console.error('Uncaught exception', err);
    shutdown('uncaughtException').catch(() => process.exit(1));
});
