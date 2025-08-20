// src/routes/vote.ts
import express from "express";
import voterAuth from "../middleware/voterAuth.js";
import { castVoteOnChainAndPersist, getResults, getResultsByLocation } from "../services/chainVoteService.js";
const router = express.Router();
/**
 * POST /api/elections/:electionId/vote
 * Auth: voterAuth (Bearer JWT)
 * Body: { candidateId: string }
 */
router.post("/elections/:electionId/vote", voterAuth, async (req, res) => {
    try {
        const electionId = req.params.electionId;
        const { candidateId, voterId } = req.body;
        if (!candidateId)
            return res.status(400).json({ ok: false, error: "candidateId required" });
        if (!voterId)
            return res.status(400).json({ ok: false, error: "voterId required" });
        // const voter = (req as any).voter as { id: string };
        const result = await castVoteOnChainAndPersist({ electionId, voterId: voterId, candidateId });
        return res.status(201).json({
            ok: true,
            txHash: result.txHash,
            vote: result.vote,
        });
    }
    catch (err) {
        console.error("vote route error:", err);
        const msg = err?.message ?? "vote failed";
        const status = err?.message?.toLowerCase?.().includes("already voted") ? 409 : 400;
        return res.status(status).json({ ok: false, error: msg });
    }
});
/**
 * GET /api/elections/:electionId/results
 * Returns authoritative results (from adapter/chain) enriched with candidate metadata.
 */
router.get("/elections/:electionId/results", async (req, res) => {
    try {
        const electionId = req.params.electionId;
        const rows = await getResults(electionId);
        res.json({ electionId, results: rows });
    }
    catch (err) {
        console.error("results route error:", err);
        return res.status(500).json({ error: err?.message ?? "server error" });
    }
});
/**
 * GET /api/elections/:electionId/results/by-location
 * Aggregates results by voter.location using DB Vote table (fast).
 */
router.get("/elections/:electionId/results/by-location", async (req, res) => {
    try {
        const electionId = req.params.electionId;
        const grouped = await getResultsByLocation(electionId);
        res.json({ electionId, byLocation: grouped });
    }
    catch (err) {
        console.error("results by-location error:", err);
        return res.status(500).json({ error: err?.message ?? "server error" });
    }
});
export default router;
