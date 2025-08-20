// src/app.ts
import express from "express";
import cors from "cors";
// import helmet from "helmet";
// import morgan from "morgan";
// import dotenv from "dotenv";

// dotenv.config();

import voterRoutes from "./routes/voter.js"; // create these route files separately
import candidateRoutes from "./routes/candidate.js";
import electionRoutes from "./routes/election.js";
import votesRouter from "./routes/voting.js";
// import authRoutes from './routes/';

const app = express();

// Middlewares
// app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
// if (process.env.NODE_ENV !== "production") app.use(morgan("dev"));

// Health check
app.get("/health", (_req, res) =>
  res.json({ ok: true, uptime: process.uptime() })
);

// API routes (implement these route modules)
// app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/voters", voterRoutes);
app.use("/api/v1/candidates", candidateRoutes);
app.use("/api/v1/elections", electionRoutes);
app.use("/api/v1/votes", votesRouter); // voteRoutes has endpoints like /api/elections/:id/vote and /api/elections/:id/results


export default app;
