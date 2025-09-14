import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../prisma.js';
import { signVoterToken } from '../utils/jwt.js';
import { nanoid } from 'nanoid';

const router = express.Router();

/**
 * Register a voter with fingerprint support
 */
router.post('/', async (req, res) => {
  try {
    const { fullName, email, phone, location, fingerprintTemplate, password } = req.body;
    if (!fullName) return res.status(400).json({ error: 'fullName required' });

    const voterIdentifier = `VOTER-${nanoid(10)}`;
    const fingerprintHash = fingerprintTemplate ? await bcrypt.hash(fingerprintTemplate, 12) : null;
    const passwordHash = password ? await bcrypt.hash(password, 12) : null;

    const created = await prisma.voter.create({
      data: {
        fullName,
        email,
        phone,
        voterIdentifier,
        fingerprintHash,
        passwordHash,
        location,
        isRegistered: true,
      },
    });

    return res.status(201).json({
      id: created.id,
      voterIdentifier: created.voterIdentifier,
      fullName: created.fullName,
    });
  } catch (err: any) {
    console.error(err);
    if (err?.code === 'P2002')
      return res.status(409).json({ error: 'Unique constraint failed' });
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * Get fingerprint templates for authentication
 */
router.get('/fingerprint-templates', async (req, res) => {
  try {
    const voters = await prisma.voter.findMany({
      where: { 
        isRegistered: true,
        fingerprintHash: { not: null }
      },
      select: { 
        id: true, 
        voterIdentifier: true,
        fingerprintHash: true 
      },
    });

    // Return templates in format expected by fingerprint service
    const templates = voters.map(voter => ({
      user_id: voter.id,
      voter_identifier: voter.voterIdentifier,
      template: voter.fingerprintHash // In practice, you'd decrypt/process this
    }));

    return res.json({ templates });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * Verify voter (biometric or password)
 */
router.post('/verify', async (req, res) => {
  try {
    const { fingerprintTemplate, password, email } = req.body;
    if (!fingerprintTemplate && !password)
      return res.status(400).json({ error: 'Provide fingerprintTemplate or password' });

    let voter = null;
    if (email) {
      voter = await prisma.voter.findUnique({ where: { email } });
      if (!voter) return res.status(404).json({ error: 'Voter not found' });
    } else {
      const voters = await prisma.voter.findMany({
        where: { isRegistered: true },
        select: { id: true, fingerprintHash: true, passwordHash: true },
      });

      if (fingerprintTemplate) {
        for (const v of voters) {
          if (v.fingerprintHash && await bcrypt.compare(fingerprintTemplate, v.fingerprintHash)) {
            voter = await prisma.voter.findUnique({ where: { id: v.id } });
            break;
          }
        }
      } else if (password) {
        for (const v of voters) {
          if (v.passwordHash && await bcrypt.compare(password, v.passwordHash)) {
            voter = await prisma.voter.findUnique({ where: { id: v.id } });
            break;
          }
        }
      }
    }

    if (!voter) return res.status(401).json({ error: 'Verification failed' });

    const token = signVoterToken({ voterId: voter.id });
    return res.json({
      ok: true,
      token,
      voter: {
        id: voter.id,
        fullName: voter.fullName,
        hasVoted: voter.hasVoted,
        location: voter.location,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/** Get all voters */
router.get('/', async (_req, res) => {
  const all = await prisma.voter.findMany({
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      voterIdentifier: true,
      location: true,
      isRegistered: true,
      hasVoted: true,
      registeredAt: true,
    },
  });
  res.json(all);
});

/** Get one voter */
router.get('/:id', async (req, res) => {
  const v = await prisma.voter.findUnique({ where: { id: req.params.id } });
  if (!v) return res.status(404).json({ error: 'Not found' });
  const { fingerprintHash, passwordHash, ...rest } = v as any;
  res.json(rest);
});

/** Update voter */
router.put('/:id', async (req, res) => {
  const { fullName, email, phone, location } = req.body;
  try {
    const updated = await prisma.voter.update({
      where: { id: req.params.id },
      data: { fullName, email, phone, location },
    });
    return res.json({ ok: true, id: updated.id });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: 'Update failed' });
  }
});

/** Delete voter */
router.delete('/:id', async (req, res) => {
  try {
    await prisma.voter.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: 'Delete failed' });
  }
});

export default router;