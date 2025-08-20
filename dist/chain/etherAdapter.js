// src/chain/ethersAdapter.ts
import fs from "fs";
import path from "path";
import { Contract, JsonRpcProvider, Wallet, keccak256, toUtf8Bytes } from "ethers";
const DEPLOY_PATH = process.env.DEPLOY_INFO ?? path.resolve("deploy/voting.json");
export class EthersAdapter {
    async init() {
        // provider and signer
        const RPC = process.env.RPC_URL ?? "http://127.0.0.1:8545";
        this.provider = new JsonRpcProvider(RPC);
        const pk = process.env.PRIVATE_KEY;
        if (!pk)
            throw new Error("PRIVATE_KEY required for EthersAdapter");
        this.signer = new Wallet(pk, this.provider);
        // read deployed contract (deploy/voting.json created by hardhat deploy)
        if (!fs.existsSync(DEPLOY_PATH)) {
            throw new Error(`deploy/voting.json missing. Deploy first. Expected at: ${DEPLOY_PATH}`);
        }
        const raw = JSON.parse(fs.readFileSync(DEPLOY_PATH, "utf-8"));
        this.contract = new Contract(raw.address, raw.abi, this.signer);
    }
    async registerElectionOnChain(electionId, candidateIds, startAtSec, endAtSec) {
        // electionId and candidateIds are expected to be chain-format (e.g. bytes32 hex strings)
        const tx = await this.contract.createElection(electionId, "offchain-title", startAtSec, endAtSec, candidateIds);
        const receipt = await tx.wait();
        return { transactionHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
    }
    async castVote(electionId, voterIdHash, candidateChainId, candidateIndex) {
        // use ethers v6 top-level keccak256 / toUtf8Bytes
        const txRef = keccak256(toUtf8Bytes(`${Date.now()}`));
        const tx = await this.contract.vote(electionId, voterIdHash, candidateIndex, txRef, { gasLimit: 500000 });
        const receipt = await tx.wait();
        return { transactionHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
    }
    async getCandidates(electionId) {
        const countBN = await this.contract.getCandidatesCount(electionId);
        const count = countBN.toNumber();
        const arr = [];
        for (let i = 0; i < count; i++) {
            const c = await this.contract.getCandidateId(electionId, i);
            arr.push(c);
        }
        return arr;
    }
    async getResults(electionId) {
        const cands = await this.getCandidates(electionId);
        const res = {};
        for (let i = 0; i < cands.length; i++) {
            const v = await this.contract.getVotes(electionId, i);
            res[cands[i]] = Number(v.toString());
        }
        return res;
    }
    async checkVoterVoted(electionId, voterIdHash) {
        return await this.contract.checkHasVoted(electionId, voterIdHash);
    }
}
