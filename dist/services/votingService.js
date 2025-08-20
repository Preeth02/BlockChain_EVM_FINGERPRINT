// voting service updated
import { PrismaClient } from '@prisma/client';
import { BlockchainService } from "../blockchain/blockChainService.js";
const prisma = new PrismaClient();
export class VotingService {
    // Remove the constructor and blockchain service instance
    // We'll use the singleton pattern instead
    async castVote(electionId, candidateId, voterId) {
        try {
            // Get the blockchain service instance
            const blockchainService = BlockchainService.getInstance();
            // 1. Validate election exists and is active
            const election = await prisma.election.findUnique({
                where: { id: electionId },
                include: { candidates: true }
            });
            if (!election) {
                return { success: false, message: 'Election not found' };
            }
            if (election.status !== 'ONGOING') {
                return { success: false, message: 'Election is not currently active' };
            }
            const now = new Date();
            if (now < election.startAt || now > election.endAt) {
                return { success: false, message: 'Election is not in voting period' };
            }
            // 2. Validate voter exists and hasn't voted
            const voter = await prisma.voter.findUnique({
                where: { id: voterId }
            });
            if (!voter) {
                return { success: false, message: 'Voter not found' };
            }
            if (!voter.isRegistered) {
                return { success: false, message: 'Voter is not registered' };
            }
            // Check if voter has already voted in this election
            const existingVote = await prisma.vote.findUnique({
                where: {
                    electionId_voterId: {
                        electionId,
                        voterId
                    }
                }
            });
            if (existingVote) {
                return { success: false, message: 'Voter has already voted in this election' };
            }
            // 3. Validate candidate exists for this election
            const candidate = await prisma.candidate.findFirst({
                where: {
                    id: candidateId,
                    electionId: electionId
                }
            });
            if (!candidate) {
                return { success: false, message: 'Candidate not found for this election' };
            }
            // 4. Cast vote on blockchain first
            const voteData = {
                electionId,
                candidateId,
                voterId,
                constituency: candidate.constituency || 'default'
            };
            const txHash = await blockchainService.castVoteOnChain(voteData);
            // 5. Store vote in database as backup
            const vote = await prisma.vote.create({
                data: {
                    electionId,
                    candidateId,
                    voterId,
                    txHash,
                    blockNumber: null // Will be updated when block is mined
                },
                include: {
                    voter: {
                        select: {
                            id: true,
                            fullName: true,
                            location: true
                        }
                    },
                    candidate: {
                        select: {
                            id: true,
                            name: true,
                            party: true,
                            constituency: true
                        }
                    }
                }
            });
            // 6. Update voter status
            await prisma.voter.update({
                where: { id: voterId },
                data: { hasVoted: true }
            });
            return {
                success: true,
                message: 'Vote cast successfully',
                txHash,
                vote
            };
        }
        catch (error) {
            console.error('Error casting vote:', error);
            return {
                success: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
    async getElectionResults(electionId) {
        try {
            const blockchainService = BlockchainService.getInstance();
            // Get results from blockchain (primary source)
            const blockchainResults = await blockchainService.getElectionResults(electionId);
            // Get election details from database
            const election = await prisma.election.findUnique({
                where: { id: electionId },
                include: {
                    candidates: true
                }
            });
            if (!election) {
                return { success: false, message: 'Election not found' };
            }
            // Calculate overall results
            const candidateResults = new Map();
            const constituencyResults = new Map();
            for (const vote of blockchainResults) {
                // Overall candidate votes
                candidateResults.set(vote.candidateId, (candidateResults.get(vote.candidateId) || 0) + 1);
                // Constituency-wise results
                if (!constituencyResults.has(vote.constituency)) {
                    constituencyResults.set(vote.constituency, new Map());
                }
                const constituencyMap = constituencyResults.get(vote.constituency);
                constituencyMap.set(vote.candidateId, (constituencyMap.get(vote.candidateId) || 0) + 1);
            }
            // Format results
            const overallResults = election.candidates.map(candidate => ({
                candidateId: candidate.id,
                candidateName: candidate.name,
                party: candidate.party,
                constituency: candidate.constituency,
                votes: candidateResults.get(candidate.id) || 0
            }));
            const constituencyBreakdown = {};
            for (const [constituency, candidateVotes] of constituencyResults) {
                constituencyBreakdown[constituency] = election.candidates.map(candidate => ({
                    candidateId: candidate.id,
                    candidateName: candidate.name,
                    party: candidate.party,
                    votes: candidateVotes.get(candidate.id) || 0
                }));
            }
            const totalVotes = await blockchainService.getTotalVotes(electionId);
            return {
                success: true,
                results: {
                    electionId,
                    electionTitle: election.title,
                    totalVotes,
                    overallResults: overallResults.sort((a, b) => b.votes - a.votes),
                    constituencyResults: constituencyBreakdown,
                    blockchainVerified: true,
                    lastUpdated: new Date()
                }
            };
        }
        catch (error) {
            console.error('Error getting election results:', error);
            return {
                success: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
    async getConstituencyResults(electionId, constituency) {
        try {
            const blockchainService = BlockchainService.getInstance();
            const election = await prisma.election.findUnique({
                where: { id: electionId },
                include: {
                    candidates: {
                        where: { constituency }
                    }
                }
            });
            if (!election) {
                return { success: false, message: 'Election not found' };
            }
            const candidateResults = [];
            for (const candidate of election.candidates) {
                const votes = await blockchainService.getConstituencyResults(electionId, constituency, candidate.id);
                candidateResults.push({
                    candidateId: candidate.id,
                    candidateName: candidate.name,
                    party: candidate.party,
                    votes
                });
            }
            return {
                success: true,
                results: {
                    electionId,
                    constituency,
                    candidates: candidateResults.sort((a, b) => b.votes - a.votes),
                    totalVotes: candidateResults.reduce((sum, c) => sum + c.votes, 0)
                }
            };
        }
        catch (error) {
            console.error('Error getting constituency results:', error);
            return {
                success: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
    async createElectionOnBlockchain(electionId) {
        try {
            const blockchainService = BlockchainService.getInstance();
            const election = await prisma.election.findUnique({
                where: { id: electionId },
                include: { candidates: true }
            });
            if (!election) {
                return { success: false, message: 'Election not found' };
            }
            // Get unique constituencies
            const constituencies = [...new Set(election.candidates.map(c => c.constituency || 'default'))];
            const electionData = {
                id: election.id,
                title: election.title,
                startTime: Math.floor(election.startAt.getTime() / 1000),
                endTime: Math.floor(election.endAt.getTime() / 1000),
                constituencies
            };
            const txHash = await blockchainService.createElectionOnChain(electionData);
            // Update election with blockchain reference
            await prisma.election.update({
                where: { id: electionId },
                data: { blockchainRef: txHash }
            });
            return {
                success: true,
                message: 'Election created on blockchain successfully',
                txHash
            };
        }
        catch (error) {
            console.error('Error creating election on blockchain:', error);
            return {
                success: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
    async endElectionOnBlockchain(electionId) {
        try {
            const blockchainService = BlockchainService.getInstance();
            const txHash = await blockchainService.endElection(electionId);
            // Update election status in database
            await prisma.election.update({
                where: { id: electionId },
                data: { status: 'COMPLETED' }
            });
            return {
                success: true,
                message: 'Election ended on blockchain successfully',
                txHash
            };
        }
        catch (error) {
            console.error('Error ending election on blockchain:', error);
            return {
                success: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
    async getBlockchainStats() {
        try {
            const blockchainService = BlockchainService.getInstance();
            return await blockchainService.getBlockchainStats();
        }
        catch (error) {
            console.error('Error getting blockchain stats:', error);
            throw error;
        }
    }
    async verifyVote(electionId, voterId) {
        try {
            const blockchainService = BlockchainService.getInstance();
            // Get vote from database
            const dbVote = await prisma.vote.findUnique({
                where: {
                    electionId_voterId: {
                        electionId,
                        voterId
                    }
                }
            });
            if (!dbVote) {
                return {
                    success: true,
                    verified: false,
                    message: 'No vote found for this voter in this election'
                };
            }
            // Get blockchain results
            const blockchainResults = await blockchainService.getElectionResults(electionId);
            const blockchainVote = blockchainResults.find(v => v.voterId === voterId);
            if (!blockchainVote) {
                return {
                    success: true,
                    verified: false,
                    message: 'Vote not found on blockchain'
                };
            }
            // Verify vote consistency
            const isVerified = blockchainVote.candidateId === dbVote.candidateId;
            return {
                success: true,
                verified: isVerified,
                message: isVerified ? 'Vote verified successfully' : 'Vote verification failed - mismatch detected'
            };
        }
        catch (error) {
            console.error('Error verifying vote:', error);
            return {
                success: false,
                verified: false,
                message: error instanceof Error ? error.message : 'Unknown error occurred'
            };
        }
    }
}
