// src/routes/admin.ts
import express from "express";
import { AdminController } from "../controllers/adminControllers.js";
import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();
const adminController = new AdminController();

// Public routes
router.post("/login", adminController.login.bind(adminController));

// Protected routes
router.get("/dashboard/stats", adminAuth, adminController.getDashboardStats.bind(adminController));

export default router;