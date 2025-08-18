// src/utils/jwt.ts
import jwt, { Secret, SignOptions } from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

// Ensure JWT_SECRET is always a string
type VoterPayload = { voterId: string; iat?: number; exp?: number };

type VerifyOk = { ok: true; data: VoterPayload };
type VerifyErr = { ok: false; error: any };

export function signVoterToken(payload: { voterId: string }) {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET as Secret,
    {
      expiresIn: process.env.JWT_EXPIRES as string | number,
    } as SignOptions
  );
}

export function verifyVoterToken(token: string): VerifyOk | VerifyErr {
  try {
    const data = jwt.verify(token, process.env.JWT_SECRET!) as VoterPayload;
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: err };
  }
}
