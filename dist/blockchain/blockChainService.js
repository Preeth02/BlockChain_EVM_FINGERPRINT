// blockchain/blockchainService.ts
import Web3 from "web3";
export class BlockchainService {
    // Private constructor for singleton
    constructor() {
        this.contract = null;
        this.accounts = [];
        this.contractAddress = null;
        /** Your ABI (as provided). Keep as any[] to avoid generic headaches */
        this.contractABI = [
            { inputs: [], stateMutability: "nonpayable", type: "constructor" },
            {
                anonymous: false,
                inputs: [
                    { indexed: true, internalType: "string", name: "electionId", type: "string" },
                    { indexed: false, internalType: "string", name: "title", type: "string" },
                    { indexed: false, internalType: "uint256", name: "startTime", type: "uint256" },
                    { indexed: false, internalType: "uint256", name: "endTime", type: "uint256" }
                ],
                name: "ElectionCreated",
                type: "event"
            },
            {
                anonymous: false,
                inputs: [
                    { indexed: true, internalType: "string", name: "electionId", type: "string" },
                    { indexed: true, internalType: "string", name: "candidateId", type: "string" },
                    { indexed: true, internalType: "string", name: "voterId", type: "string" },
                    { indexed: false, internalType: "string", name: "constituency", type: "string" },
                    { indexed: false, internalType: "uint256", name: "timestamp", type: "uint256" },
                    { indexed: false, internalType: "bytes32", name: "voteHash", type: "bytes32" }
                ],
                name: "VoteCast",
                type: "event"
            },
            {
                inputs: [
                    { internalType: "string", name: "electionId", type: "string" },
                    { internalType: "string", name: "candidateId", type: "string" },
                    { internalType: "string", name: "voterId", type: "string" },
                    { internalType: "string", name: "constituency", type: "string" }
                ],
                name: "castVote",
                outputs: [],
                stateMutability: "nonpayable",
                type: "function"
            },
            {
                inputs: [
                    { internalType: "string", name: "electionId", type: "string" },
                    { internalType: "string", name: "title", type: "string" },
                    { internalType: "uint256", name: "startTime", type: "uint256" },
                    { internalType: "uint256", name: "endTime", type: "uint256" },
                    { internalType: "string[]", name: "constituencies", type: "string[]" }
                ],
                name: "createElection",
                outputs: [],
                stateMutability: "nonpayable",
                type: "function"
            },
            {
                inputs: [{ internalType: "string", name: "electionId", type: "string" }],
                name: "endElection",
                outputs: [],
                stateMutability: "nonpayable",
                type: "function"
            },
            {
                inputs: [
                    { internalType: "string", name: "electionId", type: "string" },
                    { internalType: "string", name: "candidateId", type: "string" }
                ],
                name: "getCandidateVotes",
                outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [
                    { internalType: "string", name: "electionId", type: "string" },
                    { internalType: "string", name: "constituency", type: "string" },
                    { internalType: "string", name: "candidateId", type: "string" }
                ],
                name: "getConstituencyResults",
                outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [{ internalType: "string", name: "electionId", type: "string" }],
                name: "getElectionResults",
                outputs: [
                    {
                        components: [
                            { internalType: "string", name: "electionId", type: "string" },
                            { internalType: "string", name: "candidateId", type: "string" },
                            { internalType: "string", name: "voterId", type: "string" },
                            { internalType: "uint256", name: "timestamp", type: "uint256" },
                            { internalType: "string", name: "constituency", type: "string" },
                            { internalType: "bytes32", name: "voteHash", type: "bytes32" }
                        ],
                        internalType: "struct VotingContract.Vote[]",
                        name: "",
                        type: "tuple[]"
                    }
                ],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [{ internalType: "string", name: "electionId", type: "string" }],
                name: "getElectionConstituencies",
                outputs: [{ internalType: "string[]", name: "", type: "string[]" }],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [{ internalType: "string", name: "electionId", type: "string" }],
                name: "getTotalVotes",
                outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [],
                name: "getBlockchainStats",
                outputs: [
                    { internalType: "uint256", name: "", type: "uint256" },
                    { internalType: "uint256", name: "", type: "uint256" }
                ],
                stateMutability: "view",
                type: "function"
            },
            {
                inputs: [],
                name: "owner",
                outputs: [{ internalType: "address", name: "", type: "address" }],
                stateMutability: "view",
                type: "function"
            }
        ];
        /**
         * IMPORTANT: Replace this with your actual compiled contract bytecode
         * You can get this from:
         * 1. Hardhat: artifacts/contracts/YourContract.sol/YourContract.json (bytecode field)
         * 2. Truffle: build/contracts/YourContract.json (bytecode field)
         * 3. Remix: Compilation artifacts
         *
         * For now, using a simple storage contract bytecode as placeholder
         */
        this.contractBytecode = "0x608060405234801561001057600080fd5b50336000806101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff1602179055506106a3806100526000396000f3fe608060405234801561001057600080fd5b50600436106100575760003560e01c806360fe47b11461005c5780636d4ce63c146100785780638da5cb5b14610096578063893d20e8146100b4578063a6f9dae1146100d2575b600080fd5b610076600480360381019061007191906103ef565b6100ee565b005b610080610138565b60405161008d919061042b565b60405180910390f35b61009e610141565b6040516100ab9190610485565b60405180910390f35b6100bc610167565b6040516100c99190610485565b60405180910390f35b6100ec60048036038101906100e791906104cc565b610190565b005b6000809054906101000a900473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff161461014657600080fd5b8060018190555050565b60008054906101000a900473ffffffffffffffffffffffffffffffffffffffff1681565b60008060009054906101000a900473ffffffffffffffffffffffffffffffffffffffff16905090565b6000809054906101000a900473ffffffffffffffffffffffffffffffffffffffff1673ffffffffffffffffffffffffffffffffffffffff163373ffffffffffffffffffffffffffffffffffffffff16146101e857600080fd5b8073ffffffffffffffffffffffffffffffffffffffff166000806101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff16021790555050565b600080fd5b6000819050919050565b61025981610246565b811461026457600080fd5b50565b60008135905061027681610250565b92915050565b6000602082840312156102925761029161022c565b5b60006102a084828501610267565b91505092915050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052602260045260246000fd5b600060028204905060018216806102f057607f821691505b602082108103610303576103026102a9565b5b50919050565b7f4e487b7100000000000000000000000000000000000000000000000000000000600052601160045260246000fd5b600061034382610246565b915061034e83610246565b925082820190508082111561036657610365610309565b5b92915050565b600073ffffffffffffffffffffffffffffffffffffffff82169050919050565b60006103978261036c565b9050919050565b6103a78161038c565b81146103b257600080fd5b50565b6000813590506103c48161039e565b92915050565b6000602082840312156103e0576103df61022c565b5b60006103ee848285016103b5565b9150509291505056fea26469706673582212208c3c8b1e4a8f3c9d7e5b2a1c3f4e5d6c7b8a9e0f1a2b3c4d5e6f7a8b9c0d1e2f63736f6c63430008120033";
    }
    /**
     * Static method to initialize the service
     * Call this ONCE at app start
     */
    static async init(rpcUrl, contractAddress, abiPath) {
        if (BlockchainService.instance) {
            console.log("BlockchainService already initialized");
            return;
        }
        const service = new BlockchainService();
        await service.initialize(rpcUrl, contractAddress);
        BlockchainService.instance = service;
    }
    /**
     * Get the singleton instance
     */
    static getInstance() {
        if (!BlockchainService.instance) {
            throw new Error("BlockchainService not initialized. Call init() first.");
        }
        return BlockchainService.instance;
    }
    /**
     * Private initialization method
     */
    async initialize(rpcUrl, contractAddress) {
        this.web3 = new Web3(rpcUrl);
        this.accounts = await this.web3.eth.getAccounts();
        if (!this.accounts.length) {
            throw new Error("No accounts available from provider");
        }
        if (contractAddress) {
            // Use existing contract
            this.contract = new this.web3.eth.Contract(this.contractABI, contractAddress);
            this.contractAddress = contractAddress;
            console.log("✅ Connected to existing contract at:", contractAddress);
        }
        else {
            // Deploy new contract
            await this.deployContract();
        }
    }
    /**
     * Deploy a new contract
     */
    async deployContract() {
        const contract = new this.web3.eth.Contract(this.contractABI);
        const deployed = await contract
            .deploy({ data: this.contractBytecode })
            .send({
            from: this.accounts[0],
            gas: "0x5B8D80", // 6,000,000 in hex
            gasPrice: "0x4A817C800" // 20 gwei in hex
        });
        this.contract = deployed;
        this.contractAddress = deployed.options.address ?? null;
        if (!this.contractAddress) {
            throw new Error("Deployment succeeded but no contract address found");
        }
        console.log("✅ Deployed new contract at:", this.contractAddress);
    }
    /** Helpers */
    ensureReady() {
        if (!this.web3 || !this.contract || !this.contractAddress) {
            throw new Error("BlockchainService not properly initialized");
        }
    }
    /** Public API Methods */
    async createElectionOnChain(election) {
        this.ensureReady();
        const tx = await this.contract.methods
            .createElection(election.id, election.title, election.startTime, election.endTime, election.constituencies)
            .send({
            from: this.accounts[0],
            gas: "0x2DC6C0" // 3,000,000
        });
        return tx.transactionHash;
    }
    async castVoteOnChain(vote) {
        this.ensureReady();
        const tx = await this.contract.methods
            .castVote(vote.electionId, vote.candidateId, vote.voterId, vote.constituency)
            .send({
            from: this.accounts[0],
            gas: "0x2DC6C0" // 3,000,000
        });
        return tx.transactionHash;
    }
    async getElectionResults(electionId) {
        this.ensureReady();
        const results = await this.contract.methods.getElectionResults(electionId).call();
        return results.map((vote) => ({
            electionId: vote.electionId,
            candidateId: vote.candidateId,
            voterId: vote.voterId,
            timestamp: vote.timestamp?.toString?.() ?? String(vote.timestamp),
            constituency: vote.constituency,
            voteHash: vote.voteHash
        }));
    }
    async getCandidateVotes(electionId, candidateId) {
        this.ensureReady();
        const votes = await this.contract.methods
            .getCandidateVotes(electionId, candidateId)
            .call();
        return Number(votes);
    }
    async getConstituencyResults(electionId, constituency, candidateId) {
        this.ensureReady();
        const votes = await this.contract.methods
            .getConstituencyResults(electionId, constituency, candidateId)
            .call();
        return Number(votes);
    }
    async getTotalVotes(electionId) {
        this.ensureReady();
        const total = await this.contract.methods.getTotalVotes(electionId).call();
        return Number(total);
    }
    async endElection(electionId) {
        this.ensureReady();
        const tx = await this.contract.methods.endElection(electionId).send({
            from: this.accounts[0],
            gas: "0x0F4240" // 1,000,000
        });
        return tx.transactionHash;
    }
    async getBlockchainStats() {
        this.ensureReady();
        const stats = await this.contract.methods.getBlockchainStats().call();
        return {
            totalElections: Number(stats[0]),
            totalVotes: Number(stats[1])
        };
    }
    getContractAddress() {
        return this.contractAddress;
    }
    isInitialized() {
        return Boolean(this.web3 && this.contract && this.contractAddress);
    }
}
BlockchainService.instance = null;
