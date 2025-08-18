// src/middleware/voterAuth.ts
import { Request, Response, NextFunction } from 'express';
import { verifyVoterToken } from '../utils/jwt.js';
import prisma from '../prisma.js';

/**
 * Middleware to protect endpoints for voters.
 * Accepts:
 *  - Authorization: Bearer <jwt>  (preferred)
 * Future: accept other proof headers from Arduino (e.g. signed messages)
 */
export default async function voterAuth(req: Request, res: Response, next: NextFunction) {
  const auth = (req.headers.authorization || '').split(' ');
  if (auth.length === 2 && auth[0] === 'Bearer') {
    const token = auth[1];
    const v = verifyVoterToken(token);
    if (!v.ok) return res.status(401).json({ error: 'Invalid or expired token' });
    const voterId = v?.data.voterId;
    // confirm voter exists and is registered
    const voter = await prisma.voter.findUnique({ where: { id: voterId }});
    if (!voter || !voter.isRegistered) return res.status(403).json({ error: 'Not a registered voter' });
    // attach voter info to request
    (req as any).voter = { id: voter.id, fullName: voter.fullName, hasVoted: voter.hasVoted, location: voter.location };
    return next();
  }

  // fallback: future-proof — allow header X-VOTER-ID for local dev (NOT for production)
  const fallbackId = req.header('X-VOTER-ID');
  if (fallbackId) {
    const voter = await prisma.voter.findUnique({ where: { id: fallbackId }});
    if (!voter || !voter.isRegistered) return res.status(403).json({ error: 'Not a registered voter' });
    (req as any).voter = { id: voter.id, fullName: voter.fullName, hasVoted: voter.hasVoted, location: voter.location };
    return next();
  }

  return res.status(401).json({ error: 'Missing authorization' });
}
