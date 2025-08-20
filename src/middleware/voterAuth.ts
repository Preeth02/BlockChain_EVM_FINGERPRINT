// src/middleware/adminAuth.ts
import { Request, Response, NextFunction } from "express";
import "dotenv/config";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "";

export default function adminAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers["x-admin-secret"] as string | undefined;
  if (!ADMIN_SECRET) {
    // If admin secret not configured, deny by default
    return res.status(403).json({ error: "Admin endpoint disabled (no ADMIN_SECRET configured)" });
  }
  if (!header || header !== ADMIN_SECRET) {
    return res.status(401).json({ error: "Unauthorized (invalid admin secret)" });
  }
  next();
}
