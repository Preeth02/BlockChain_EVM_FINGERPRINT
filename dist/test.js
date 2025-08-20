import { BlockchainService } from "./blockchain/blockChainService.js";
(async () => {
    const chain = new BlockchainService();
    await chain.init();
    // Create an election
    const electionTx = await chain.createElectionOnChain({
        id: "election-2025",
        title: "Local Council 2025",
        startTime: Math.floor(Date.now() / 1000) - 60,
        endTime: Math.floor(Date.now() / 1000) + 3600,
        constituencies: ["Ward-A", "Ward-B"]
    });
    console.log("Create election tx:", electionTx);
    // Cast votes
    const v1 = await chain.castVoteOnChain({
        electionId: "election-2025",
        candidateId: "cand-1",
        voterId: "voter-1",
        constituency: "Ward-A"
    });
    const v2 = await chain.castVoteOnChain({
        electionId: "election-2025",
        candidateId: "cand-2",
        voterId: "voter-2",
        constituency: "Ward-B"
    });
    console.log("Vote tx hashes:", v1, v2);
    // Totals
    console.log("Total votes:", await chain.getTotalVotes("election-2025"));
    console.log("cand-1 votes:", await chain.getCandidateVotes("election-2025", "cand-1"));
    console.log("Ward-A cand-1:", await chain.getConstituencyResults("election-2025", "Ward-A", "cand-1"));
    console.log("Results:", await chain.getElectionResults("election-2025"));
})();
