import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
const DATA_DIR = path.resolve("data");
const ONCHAIN_PATH = path.join(DATA_DIR, "onchain.json");
/**
 * onchain.json structure:
 * {
 *   elections: {
 *     [electionId]: { startAt: number, endAt: number, candidates: [chainId,...], votes: [ {voterHash, candidateChainId, ts} ] }
 *   }
 * }
 */
function hashRandom() {
    return crypto.randomBytes(16).toString("hex");
}
export class FileAdapter {
    constructor() {
        this.store = { elections: {} };
        this.initialized = false;
    }
    async init() {
        if (this.initialized)
            return;
        await fs.mkdir(DATA_DIR, { recursive: true });
        try {
            const raw = await fs.readFile(ONCHAIN_PATH, "utf-8");
            this.store = JSON.parse(raw);
        }
        catch (_) {
            this.store = { elections: {} };
            await this.flush();
        }
        this.initialized = true;
    }
    async flush() {
        await fs.writeFile(ONCHAIN_PATH, JSON.stringify(this.store, null, 2));
    }
    async registerElectionOnChain(electionId, candidateIds, startAtSec, endAtSec) {
        await this.init();
        if (this.store.elections[electionId])
            throw new Error("already registered");
        // copy candidate chain IDs
        this.store.elections[electionId] = { startAtSec, endAtSec, candidates: candidateIds, votes: [] };
        await this.flush();
        return { transactionHash: `file_${hashRandom()}` };
    }
    async castVote(electionId, voterIdHash, candidateChainId) {
        await this.init();
        const e = this.store.elections[electionId];
        if (!e)
            throw new Error("election not found");
        const now = Math.floor(Date.now() / 1000);
        if (now < e.startAtSec || now > e.endAtSec)
            throw new Error("election not active");
        // check double vote
        if (e.votes.find((v) => v.voterHash === voterIdHash))
            throw new Error("voter already voted");
        // record vote
        const rec = { voterHash: voterIdHash, candidateChainId, ts: Date.now(), txRef: `filetx_${hashRandom()}` };
        e.votes.push(rec);
        await this.flush();
        return { transactionHash: rec.txRef };
    }
    async getCandidates(electionId) {
        await this.init();
        const e = this.store.elections[electionId];
        if (!e)
            throw new Error("election not found");
        return e.candidates.slice();
    }
    async getResults(electionId) {
        await this.init();
        const e = this.store.elections[electionId];
        if (!e)
            throw new Error("election not found");
        const tally = {};
        for (const v of e.votes) {
            tally[v.candidateChainId] = (tally[v.candidateChainId] ?? 0) + 1;
        }
        return tally;
    }
    async checkVoterVoted(electionId, voterIdHash) {
        await this.init();
        const e = this.store.elections[electionId];
        if (!e)
            throw new Error("election not found");
        return !!e.votes.find((v) => v.voterHash === voterIdHash);
    }
}
