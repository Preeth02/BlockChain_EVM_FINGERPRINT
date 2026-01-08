// src/app.ts
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import voterRoutes from "./routes/voter.js";
import candidateRoutes from "./routes/candidate.js";
import electionRoutes from "./routes/election.js";
import votesRouter from "./routes/voting.js";
import adminRoutes from "./routes/admin.js";

const app = express();

// Middlewares
app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173", "*"], // Add your frontend URLs
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve static files (for frontend)
app.use(express.static(path.join(__dirname, "../public")));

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

import fingerprintRoutes from "./routes/fingerprint.js";

// Then add the route:
app.use("/api/v1/fingerprint", fingerprintRoutes);

// Add after your existing fingerprint routes
// import fingerprintTestRoutes from "./routes/fingerprintTest.js";
// app.use("/api/v1/fingerprint/debug", fingerprintTestRoutes);

// Serve frontend for all other routes (SPA support)
// import { SerialPort } from "serialport";

// app.get("/test-serial", async (req, res) => {
//   console.log("🧪 TEST SERIAL: Opening COM3");

//   let port: SerialPort | null = null;

//   try {
//     port = new SerialPort({
//       path: "COM3",
//       baudRate: 9600,
//       autoOpen: false,
//     });

//     await new Promise<void>((resolve, reject) => {
//       port!.open(err => {
//         if (err) reject(err);
//         else resolve();
//       });
//     });

//     port.write("STATUS\n");

//     // close after short delay
//     setTimeout(() => {
//       port?.close();
//     }, 500);

//     res.send("STATUS command sent to fingerprint sensor");
//   } catch (err: any) {
//     console.error("❌ Serial test failed:", err.message);
//     res.status(500).send(`Serial error: ${err.message}`);
//   }
// });
// Add after your existing fingerprint routes
// app.get("/api/v1/debug/port-status", (req, res) => {
//   res.json({
//     portLock: portLock, // You'll need to export this from controller
//     activePort: activePort ? "Open" : "Closed",
//   });
// });
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

export default app;
