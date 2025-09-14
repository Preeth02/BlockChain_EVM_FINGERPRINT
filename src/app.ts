// src/app.ts
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import voterRoutes from "./routes/voter.js";
import candidateRoutes from "./routes/candidate.js";
import electionRoutes from "./routes/election.js";
import votesRouter from "./routes/voting.js";
import adminRoutes from "./routes/admin.js";

const app = express();

// Middlewares
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', '*'], // Add your frontend URLs
  credentials: true
}));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve static files (for frontend)
app.use(express.static(path.join(__dirname, '../public')));

// Health check
app.get("/health", (_req, res) =>
  res.json({ ok: true, uptime: process.uptime() })
);

// API routes
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/voters", voterRoutes);
app.use("/api/v1/candidates", candidateRoutes);
app.use("/api/v1/elections", electionRoutes);
app.use("/api/v1/votes", votesRouter);

// Serve frontend for all other routes (SPA support)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

export default app;