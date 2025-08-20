import express from 'express';
import prisma from '../prisma.js';
const router = express.Router();
/** Create candidate */
router.post('/', async (req, res) => {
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
/** Update candidate */
router.put('/:id', async (req, res) => {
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
/** Delete candidate */
router.delete('/:id', async (req, res) => {
    try {
        await prisma.candidate.delete({ where: { id: req.params.id } });
        res.json({ ok: true });
    }
    catch (err) {
        console.error(err);
        res.status(400).json({ error: 'Delete failed' });
    }
});
/** Get candidate by id */
router.get('/:id', async (req, res) => {
    const c = await prisma.candidate.findUnique({ where: { id: req.params.id } });
    if (!c)
        return res.status(404).json({ error: 'Not found' });
    res.json(c);
});
/** Get all candidates */
router.get('/', async (_req, res) => {
    const all = await prisma.candidate.findMany();
    res.json(all);
});
export default router;
