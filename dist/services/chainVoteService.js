// src/services/chainVoteService.ts
import prisma from "../prisma.js";
import { getAdapter } from "../chain/factory.js";
import { idToBytes32 } from "../chain/utils.js";
/**
 * Casts vote on-chain and persists in DB after tx confirmation.
 * Also auto-registers election on-chain (reads candidates from DB and calls adapter.registerElectionOnChain)
 * if adapter indicates the election is not registered yet.
 */
export async function castVoteOnChainAndPersist(params) {
    const { electionId, voterId, candidateId } = params;
    // --- DB checks
    const voter = await prisma.voter.findUnique({ where: { id: voterId } });
    if (!voter)
        throw new Error("Voter not found");
    if (voter.hasVoted)
        throw new Error("Voter already voted (DB)");
    const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
    if (!candidate)
        throw new Error("Candidate not found");
    if (candidate.electionId !== electionId)
        throw new Error("Candidate not part of election");
    const adapter = await getAdapter();
    const electionChainId = idToBytes32(electionId);
    const candidateChainId = idToBytes32(candidateId);
    const voterHash = idToBytes32(voterId);
    // --- Ensure election is registered on chain (auto-register if missing)
    let candidatesOnChain = [];
    try {
        candidatesOnChain = await adapter.getCandidates(electionChainId);
    }
    catch (err) {
        // Adapter may throw if election not registered. Attempt auto-registration.
        console.warn("Election not found on chain, attempting auto-register:", err?.message);
    }
    if (!candidatesOnChain || candidatesOnChain.length === 0) {
        // Read DB candidates and register on-chain
        const electionWithCandidates = await prisma.election.findUnique({
            where: { id: electionId },
            include: { candidates: true },
        });
        if (!electionWithCandidates)
            throw new Error("Election not found in DB for auto-register");
        const candidateChainIds = electionWithCandidates.candidates.map((c) => idToBytes32(c.id));
        const startAtSec = Math.floor(electionWithCandidates.startAt.getTime() / 1000);
        const endAtSec = Math.floor(electionWithCandidates.endAt.getTime() / 1000);
        // Auto-register (adapter will either call contract or write to file adapter)
        await adapter.registerElectionOnChain(electionChainId, candidateChainIds, startAtSec, endAtSec);
        // refresh candidatesOnChain
        candidatesOnChain = await adapter.getCandidates(electionChainId);
    }
    // --- Prevent double-vote on-chain
    const alreadyOnChain = await adapter.checkVoterVoted(electionChainId, voterHash).catch(() => false);
    if (alreadyOnChain)
        throw new Error("Voter already voted (on-chain)");
    // --- find candidate index on-chain
    const candidateIndex = candidatesOnChain.findIndex((c) => c === candidateChainId);
    if (candidateIndex === -1)
        throw new Error("Candidate not registered on chain for this election");
    // --- cast vote on-chain
    const receipt = await adapter.castVote(electionChainId, voterHash, candidateChainId, candidateIndex);
    // --- persist DB AFTER on-chain confirmation (atomic DB transaction)
    const [updatedVoter, createdVote] = await prisma.$transaction([
        prisma.voter.update({ where: { id: voterId }, data: { hasVoted: true } }),
        prisma.vote.create({
            data: {
                electionId,
                candidateId,
                voterId,
                txHash: receipt.transactionHash,
                blockNumber: receipt.blockNumber ?? undefined,
            },
        }),
    ]);
    return { txHash: receipt.transactionHash, vote: createdVote };
}
/**
 * Get authoritative results from chain (via adapter) and enrich with candidate metadata.
 * Returns array: [{ chainId, candidate: {id,name,party,constituency}, votes }]
 */
export async function getResults(electionId) {
    const adapter = await getAdapter();
    const electionChainId = idToBytes32(electionId);
    const resultsMap = await adapter.getResults(electionChainId); // { chainId: votes }
    // get DB candidates
    const candidates = await prisma.candidate.findMany({
        where: { electionId },
        select: { id: true, name: true, party: true, constituency: true },
    });
    const candidateMap = {};
    for (const c of candidates) {
        candidateMap[idToBytes32(c.id)] = c;
    }
    const rows = [];
    for (const [chainId, votes] of Object.entries(resultsMap)) {
        rows.push({ chainId, candidate: candidateMap[chainId] ?? null, votes });
    }
    return rows;
}
/**
 * Aggregate results by voter location (fast DB-based aggregation)
 * Output: { "<location>": [ { candidateId, name, party, votes } ] }
 */
export async function getResultsByLocation(electionId) {
    // fetch votes with candidate and voter
    const votes = await prisma.vote.findMany({
        where: { electionId },
        include: {
            voter: { select: { id: true, location: true } },
            candidate: { select: { id: true, name: true, party: true, constituency: true } },
        },
    });
    const map = {};
    for (const v of votes) {
        const loc = v.voter?.location ?? "Unknown";
        map[loc] ?? (map[loc] = {});
        map[loc][v.candidateId] = (map[loc][v.candidateId] ?? 0) + 1;
    }
    // convert to arrays enriched with candidate name
    const out = {};
    for (const [loc, candidateCounts] of Object.entries(map)) {
        out[loc] = [];
        for (const [cid, cnt] of Object.entries(candidateCounts)) {
            // get candidate metadata
            const cMeta = votes.find((vv) => vv.candidateId === cid)?.candidate;
            out[loc].push({ candidateId: cid, name: cMeta?.name ?? null, party: cMeta?.party ?? null, votes: cnt });
        }
        out[loc].sort((a, b) => b.votes - a.votes);
    }
    return out;
}
