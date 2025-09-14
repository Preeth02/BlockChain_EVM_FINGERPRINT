// src/routes/candidate.ts
import express from 'express';
import prisma from '../prisma.js';
import adminAuth from '../middleware/adminAuth.js';
const router = express.Router();
/** Create candidate (Admin only) */
router.post('/', adminAuth, async (req, res) => {
    try {
        const { name, party, manifesto, photoUrl, electionId, constituency } = req.body;
        if (!name || !electionId)
            return res.status(400).json({ error: 'Missing required fields' });
        const created = await prisma.candidate.create({
            data: { name, party, manifesto, photoUrl, electionId, constituency },
        });
        res.status(201).json(created);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
/** Update candidate (Admin only) */
router.put('/:id', adminAuth, async (req, res) => {
    try {
        const { name, party, manifesto, photoUrl, constituency } = req.body;
        const updated = await prisma.candidate.update({
            where: { id: req.params.id },
            data: { name, party, manifesto, photoUrl, constituency },
        });
        res.json(updated);
    }
    catch (err) {
        console.error(err);
        res.status(400).json({ error: 'Update failed' });
    }
});
/** Delete candidate (Admin only) */
router.delete('/:id', adminAuth, async (req, res) => {
    try {
        await prisma.candidate.delete({ where: { id: req.params.id } });
        res.json({ ok: true });
    }
    catch (err) {
        console.error(err);
        res.status(400).json({ error: 'Delete failed' });
    }
});
/** Get candidate by id (Public) */
router.get('/:id', async (req, res) => {
    const c = await prisma.candidate.findUnique({ where: { id: req.params.id } });
    if (!c)
        return res.status(404).json({ error: 'Not found' });
    res.json(c);
});
/** Get all candidates (Public) */
router.get('/', async (_req, res) => {
    try {
        const all = await prisma.candidate.findMany({
            include: {
                election: {
                    select: {
                        id: true,
                        title: true,
                        status: true
                    }
                },
                _count: {
                    select: {
                        Vote: true
                    }
                }
            }
        });
        res.json(all);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
/** Get candidates by election and constituency (Public) */
router.get('/election/:electionId/constituency/:constituency', async (req, res) => {
    try {
        const { electionId, constituency } = req.params;
        const candidates = await prisma.candidate.findMany({
            where: {
                electionId,
                constituency
            },
            include: {
                election: {
                    select: {
                        id: true,
                        title: true,
                        status: true
                    }
                }
            }
        });
        res.json(candidates);
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
export default router;
