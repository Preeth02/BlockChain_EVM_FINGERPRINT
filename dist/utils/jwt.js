// src/utils/jwt.ts
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();
export function signVoterToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES,
    });
}
export function verifyVoterToken(token) {
    try {
        const data = jwt.verify(token, process.env.JWT_SECRET);
        return { ok: true, data };
    }
    catch (err) {
        return { ok: false, error: err };
    }
}
