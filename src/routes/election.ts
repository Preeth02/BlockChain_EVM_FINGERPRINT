import express from 'express';
import prisma from '../prisma.js';
import adminAuth from '../middleware/adminAuth.js';

const router = express.Router();

/** Create election */
router.post('/', adminAuth, async (req, res) => {
  try {
    const { title, description, startAt, endAt } = req.body;
    if (!title || !startAt || !endAt)
      return res.status(400).json({ error: 'Missing fields' });

    const created = await prisma.election.create({
      data: {
        title,
        description,
        startAt: new Date(startAt),
        endAt: new Date(endAt),
        status: 'UPCOMING',
      },
    });
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

/** Update election */
router.put('/:id', adminAuth, async (req, res) => {
  const { title, description, startAt, endAt, status } = req.body;
  try {
    const updated = await prisma.election.update({
      where: { id: req.params.id },
      data: {
        title,
        description,
        startAt: startAt ? new Date(startAt) : undefined,
        endAt: endAt ? new Date(endAt) : undefined,
        status,
      },
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Update failed' });
  }
});

/** Delete election */
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    await prisma.election.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Delete failed' });
  }
});

/** Get one election */
router.get('/:id', async (req, res) => {
  const e = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!e) return res.status(404).json({ error: 'Not found' });
  res.json(e);
});

/** Get all elections (Public) */
router.get('/', async (req, res) => {
  try {
    const elections = await prisma.election.findMany({
      include: {
        candidates: {
          select: {
            id: true,
            name: true,
            party: true,
            constituency: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    res.json(elections);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

/** Get candidates for election */
router.get('/:id/candidates', async (req, res) => {
  try {
    const electionId = req.params.id;
    const election = await prisma.election.findUnique({ where: { id: electionId } });
    if (!election) return res.status(404).json({ error: 'Election not found' });

    const candidates = await prisma.candidate.findMany({ where: { electionId } });
    res.json({ election: { id: election.id, title: election.title }, candidates });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

/** Get candidates by constituency */
router.get('/:id/candidates/constituency/:constituency', async (req, res) => {
  try {
    const { id: electionId, constituency } = req.params;
    
    const election = await prisma.election.findUnique({ where: { id: electionId } });
    if (!election) return res.status(404).json({ error: 'Election not found' });

    const candidates = await prisma.candidate.findMany({
      where: {
        electionId,
        constituency
      },
      select: {
        id: true,
        name: true,
        party: true,
        constituency: true,
        manifesto: true,
        photoUrl: true
      }
    });

    res.json({
      success: true,
      election: { id: election.id, title: election.title },
      candidates
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;