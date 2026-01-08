// src/routes/voter.ts
import express from 'express';
import prisma from '../prisma.js';
import { signVoterToken } from '../utils/jwt.js';
import { nanoid } from 'nanoid';
import { encryptFingerprintId, verifyFingerprintId } from '../utils/fingerprintEncryption.js';
import bcrypt from 'bcryptjs';

const router = express.Router();

/**
 * Register a voter with fingerprint support
 * Stores encrypted fingerprint ID
 */
router.post('/', async (req, res) => {
  try {
    const { fullName, email, phone, location, fingerprintTemplate, password } = req.body;
    if (!fullName) return res.status(400).json({ error: 'fullName required' });

    const voterIdentifier = `VOTER-${nanoid(10)}`;
    
    // Encrypt fingerprint ID if provided
    const fingerprintHash = fingerprintTemplate 
      ? encryptFingerprintId(fingerprintTemplate) 
      : null;
    
    const passwordHash = password ? await bcrypt.hash(password, 12) : null;

    console.log(`📝 Registering voter: ${fullName}`);
    if (fingerprintHash) {
      console.log(`🔐 Fingerprint ID ${fingerprintTemplate} encrypted and stored`);
    }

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

    console.log(`✅ Voter registered: ${created.voterIdentifier}`);

    return res.status(201).json({
      id: created.id,
      voterIdentifier: created.voterIdentifier,
      fullName: created.fullName,
      message: fingerprintHash 
        ? 'Voter registered with fingerprint authentication'
        : 'Voter registered successfully'
    });
  } catch (err: any) {
    console.error('❌ Registration error:', err);
    if (err?.code === 'P2002')
      return res.status(409).json({ error: 'Email or phone already exists' });
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * Verify voter (fingerprint or password)
 * Works with encrypted fingerprint IDs
 */
router.post('/verify', async (req, res) => {
  try {
    const { fingerprintTemplate, password, email } = req.body;
    if (!fingerprintTemplate && !password)
      return res.status(400).json({ error: 'Provide fingerprintTemplate or password' });

    let voter = null;
    
    // If email is provided, search by email first
    if (email) {
      voter = await prisma.voter.findUnique({ where: { email } });
      if (!voter) return res.status(404).json({ error: 'Voter not found' });

      // Verify password if provided
      if (password && voter.passwordHash) {
        const passwordMatch = await bcrypt.compare(password, voter.passwordHash);
        if (!passwordMatch) {
          return res.status(401).json({ error: 'Invalid password' });
        }
      } else if (password) {
        return res.status(401).json({ error: 'No password set for this voter' });
      }
    } else {
      // Search through all voters
      const voters = await prisma.voter.findMany({
        where: { isRegistered: true },
      });

      if (fingerprintTemplate) {
        console.log(`🔍 Verifying fingerprint template: ${fingerprintTemplate}`);
        
        // Try to match encrypted fingerprint
        for (const v of voters) {
          if (v.fingerprintHash) {
            try {
              if (verifyFingerprintId(fingerprintTemplate, v.fingerprintHash)) {
                voter = v;
                console.log(`✅ Fingerprint matched voter: ${v.fullName}`);
                break;
              }
            } catch (error) {
              console.warn(`⚠️ Could not verify fingerprint for voter ${v.id}`);
              continue;
            }
          }
        }
      } else if (password) {
        // Password verification without email
        for (const v of voters) {
          if (v.passwordHash && await bcrypt.compare(password, v.passwordHash)) {
            voter = v;
            console.log(`✅ Password matched voter: ${v.fullName}`);
            break;
          }
        }
      }
    }

    if (!voter) {
      console.log(`❌ Verification failed - no matching voter found`);
      return res.status(401).json({ error: 'Verification failed' });
    }

    const token = signVoterToken({ voterId: voter.id });
    
    console.log(`✅ Voter verified successfully: ${voter.fullName}`);
    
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
    console.error('❌ Verification error:', err);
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