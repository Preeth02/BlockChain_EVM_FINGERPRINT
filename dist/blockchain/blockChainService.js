import Web3 from "web3";
import ganache from "ganache";
/**
 * Singleton BlockchainService
 */
export class BlockchainService {
    constructor(web3) {
        this.mockMode = true;
        // Mock storage for votes and elections
        this.mockVotes = [];
        this.mockElections = new Map();
        this.web3 = web3;
    }
    /**
     * Initialize service (singleton)
     */
    static async init() {
        if (!BlockchainService.instance) {
            const provider = ganache.provider();
            const web3 = new Web3(provider);
            BlockchainService.instance = new BlockchainService(web3);
            console.log("✅ Blockchain initialized with Ganache");
        }
        return BlockchainService.instance;
    }
    /**
     * Get instance (after init)
     */
    static getInstance() {
        if (!BlockchainService.instance) {
            throw new Error("BlockchainService not initialized. Call init() first.");
        }
        return BlockchainService.instance;
    }
    isMockMode() {
        return this.mockMode;
    }
    // --------------------
    // Blockchain operations (mock for now)
    // --------------------
    async castVoteOnChain(voteData) {
        console.log("🗳️ Casting vote on chain:", voteData);
        const txHash = `0xMOCK_TX_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        // Store the vote in mock storage
        const storedVote = {
            ...voteData,
            timestamp: Date.now(),
            txHash
        };
        this.mockVotes.push(storedVote);
        console.log("✅ Vote stored in mock blockchain:", storedVote);
        return txHash;
    }
    async createElectionOnChain(election) {
        console.log("📢 Creating election on chain:", election);
        // Store election in mock storage
        this.mockElections.set(election.id, election);
        const txHash = `0xMOCK_ELECTION_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        console.log("✅ Election created in mock blockchain:", election.id);
        return txHash;
    }
    async endElection(electionId) {
        console.log("🏁 Ending election:", electionId);
        const txHash = `0xMOCK_END_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        console.log("✅ Election ended in mock blockchain:", electionId);
        return txHash;
    }
    async getElectionResults(electionId) {
        console.log("📊 Getting election results from chain:", electionId);
        // Filter votes by election ID
        const electionVotes = this.mockVotes.filter(vote => vote.electionId === electionId);
        console.log(`✅ Found ${electionVotes.length} votes for election ${electionId}`);
        return electionVotes;
    }
    async getConstituencyResults(electionId, constituency, candidateId) {
        console.log(`📍 Getting votes for candidate ${candidateId} in ${constituency} from chain`);
        // Count votes for specific candidate in specific constituency
        const voteCount = this.mockVotes.filter(vote => vote.electionId === electionId &&
            vote.constituency === constituency &&
            vote.candidateId === candidateId).length;
        console.log(`✅ Found ${voteCount} votes for candidate ${candidateId} in ${constituency}`);
        return voteCount;
    }
    async getTotalVotes(electionId) {
        console.log("🔢 Getting total votes for election:", electionId);
        // Count total votes for the election
        const totalVotes = this.mockVotes.filter(vote => vote.electionId === electionId).length;
        console.log(`✅ Total votes for election ${electionId}: ${totalVotes}`);
        return totalVotes;
    }
    async getBlockchainStats() {
        const blockNumber = await this.web3.eth.getBlockNumber();
        return {
            network: "Ganache (Mock Mode)",
            blockNumber,
            totalVotes: this.mockVotes.length,
            totalElections: this.mockElections.size,
            mockMode: this.mockMode
        };
    }
    // Utility methods for debugging
    async getAllMockVotes() {
        return [...this.mockVotes];
    }
    async clearMockData() {
        this.mockVotes = [];
        this.mockElections.clear();
        console.log("🧹 Mock data cleared");
    }
    async getMockVotesForElection(electionId) {
        return this.mockVotes.filter(vote => vote.electionId === electionId);
    }
}
