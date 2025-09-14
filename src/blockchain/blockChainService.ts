import Web3 from "web3";

interface VoteData {
  electionId: string;
  candidateId: string;
  voterId: string;
  constituency: string;
}

interface ElectionData {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  constituencies: string[];
}

interface StoredVote {
  electionId: string;
  candidateId: string;
  voterId: string;
  constituency: string;
  timestamp: number;
  txHash: string;
}

/**
 * Singleton BlockchainService with lazy Ganache initialization
 */
export class BlockchainService {
  private static instance: BlockchainService;
  private web3: Web3 | null = null;
  private mockMode: boolean = true;
  private ganacheInitialized: boolean = false;
  
  // Mock storage for votes and elections
  private mockVotes: StoredVote[] = [];
  private mockElections: Map<string, ElectionData> = new Map();

  private constructor() {
    // Don't initialize Web3 immediately to avoid µWS issues
  }

  /**
   * Initialize service (singleton) - now without immediate Ganache start
   */
  static async init(): Promise<BlockchainService> {
    if (!BlockchainService.instance) {
      BlockchainService.instance = new BlockchainService();
      console.log("✅ Blockchain service initialized (lazy mode)");
    }
    return BlockchainService.instance;
  }

  /**
   * Get instance (after init)
   */
  static getInstance(): BlockchainService {
    if (!BlockchainService.instance) {
      throw new Error("BlockchainService not initialized. Call init() first.");
    }
    return BlockchainService.instance;
  }

  /**
   * Initialize Ganache only when needed
   */
  private async initializeGanache(): Promise<void> {
    if (this.ganacheInitialized) {
      return;
    }

    try {
      // Dynamic import to avoid initial µWS loading
      const ganache = await import("ganache");
      const provider = ganache.default.provider({
        logging: { quiet: true },
        wallet: { totalAccounts: 10, defaultBalance: 1000 },
        chain: { chainId: 1337 },
      });

      this.web3 = new Web3(provider as any);
      this.ganacheInitialized = true;
      console.log("✅ Ganache initialized successfully");
    } catch (error) {
      console.warn("⚠️ Ganache initialization failed, using mock mode:", error);
      this.mockMode = true;
      this.ganacheInitialized = false;
    }
  }

  isMockMode(): boolean {
    return this.mockMode;
  }

  // --------------------
  // Blockchain operations (mock for now, can be extended)
  // --------------------
  
  async castVoteOnChain(voteData: VoteData): Promise<string> {
    console.log("🗳️ Casting vote on chain:", voteData);
    
    // Try to initialize Ganache if not done yet
    if (!this.ganacheInitialized) {
      await this.initializeGanache();
    }
    
    const txHash = `0xMOCK_TX_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Store the vote in mock storage
    const storedVote: StoredVote = {
      ...voteData,
      timestamp: Date.now(),
      txHash
    };
    
    this.mockVotes.push(storedVote);
    
    console.log("✅ Vote stored in blockchain:", storedVote);
    return txHash;
  }

  async createElectionOnChain(election: ElectionData): Promise<string> {
    console.log("📢 Creating election on chain:", election);
    
    // Try to initialize Ganache if not done yet
    if (!this.ganacheInitialized) {
      await this.initializeGanache();
    }
    
    // Store election in mock storage
    this.mockElections.set(election.id, election);
    
    const txHash = `0xMOCK_ELECTION_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log("✅ Election created in blockchain:", election.id);
    
    return txHash;
  }

  async endElection(electionId: string): Promise<string> {
    console.log("🔒 Ending election:", electionId);
    
    const txHash = `0xMOCK_END_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log("✅ Election ended in blockchain:", electionId);
    
    return txHash;
  }

  async getElectionResults(electionId: string): Promise<StoredVote[]> {
    console.log("📊 Getting election results from chain:", electionId);
    
    // Filter votes by election ID
    const electionVotes = this.mockVotes.filter(vote => vote.electionId === electionId);
    
    console.log(`✅ Found ${electionVotes.length} votes for election ${electionId}`);
    return electionVotes;
  }

  async getConstituencyResults(
    electionId: string,
    constituency: string,
    candidateId: string
  ): Promise<number> {
    console.log(`🔍 Getting votes for candidate ${candidateId} in ${constituency} from chain`);
    
    // Count votes for specific candidate in specific constituency
    const voteCount = this.mockVotes.filter(vote => 
      vote.electionId === electionId &&
      vote.constituency === constituency &&
      vote.candidateId === candidateId
    ).length;
    
    console.log(`✅ Found ${voteCount} votes for candidate ${candidateId} in ${constituency}`);
    return voteCount;
  }

  async getTotalVotes(electionId: string): Promise<number> {
    console.log("📢 Getting total votes for election:", electionId);
    
    // Count total votes for the election
    const totalVotes = this.mockVotes.filter(vote => vote.electionId === electionId).length;
    
    console.log(`✅ Total votes for election ${electionId}: ${totalVotes}`);
    return totalVotes;
  }

  async getBlockchainStats(): Promise<any> {
    let blockNumber = 0;
    
    if (this.web3 && this.ganacheInitialized) {
      try {
        blockNumber = Number(await this.web3.eth.getBlockNumber());
      } catch (error) {
        console.warn("Could not get block number:", error);
      }
    }
    
    return {
      network: this.ganacheInitialized ? "Ganache (Local)" : "Mock Mode",
      blockNumber,
      totalVotes: this.mockVotes.length,
      totalElections: this.mockElections.size,
      mockMode: this.mockMode,
      ganacheInitialized: this.ganacheInitialized
    };
  }

  // Utility methods for debugging
  async getAllMockVotes(): Promise<StoredVote[]> {
    return [...this.mockVotes];
  }

  async clearMockData(): Promise<void> {
    this.mockVotes = [];
    this.mockElections.clear();
    console.log("🧹 Mock data cleared");
  }

  async getMockVotesForElection(electionId: string): Promise<StoredVote[]> {
    return this.mockVotes.filter(vote => vote.electionId === electionId);
  }
}