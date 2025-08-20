import { Router } from 'express';
import { VotingController } from '../controllers/votingController.js';

const router = Router();
const votingController = new VotingController();

// Voting endpoints
router.post('/vote', votingController.castVote.bind(votingController));
router.get('/results/:electionId', votingController.getElectionResults.bind(votingController));
router.get('/results/:electionId/constituency/:constituency', votingController.getConstituencyResults.bind(votingController));

// Blockchain management
router.post('/election/create-on-blockchain', votingController.createElectionOnBlockchain.bind(votingController));
router.post('/election/end', votingController.endElection.bind(votingController));

// Verification and stats
router.get('/verify/:electionId/:voterId', votingController.verifyVote.bind(votingController));
router.get('/blockchain/stats', votingController.getBlockchainStats.bind(votingController));

export default router;