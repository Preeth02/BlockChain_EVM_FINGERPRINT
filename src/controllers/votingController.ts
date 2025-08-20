import { Request, Response } from 'express';
import { VotingService } from '../services/votingService.js';

const votingService = new VotingService();

export class VotingController {
  
  async castVote(req: Request, res: Response): Promise<void> {
    try {
      const { electionId, candidateId, voterId } = req.body;

      if (!electionId || !candidateId || !voterId) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: electionId, candidateId, voterId'
        });
        return;
      }

      const result = await votingService.castVote(electionId, candidateId, voterId);
      
      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error in castVote controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async getElectionResults(req: Request, res: Response): Promise<void> {
    try {
      const { electionId } = req.params;

      if (!electionId) {
        res.status(400).json({
          success: false,
          message: 'Election ID is required'
        });
        return;
      }

      const result = await votingService.getElectionResults(electionId);
      
      if (result.success) {
        res.status(200).json(result);
      } else {
        res.status(404).json(result);
      }
    } catch (error) {
      console.error('Error in getElectionResults controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async getConstituencyResults(req: Request, res: Response): Promise<void> {
    try {
      const { electionId, constituency } = req.params;

      if (!electionId || !constituency) {
        res.status(400).json({
          success: false,
          message: 'Election ID and constituency are required'
        });
        return;
      }

      const result = await votingService.getConstituencyResults(electionId, constituency);
      
      if (result.success) {
        res.status(200).json(result);
      } else {
        res.status(404).json(result);
      }
    } catch (error) {
      console.error('Error in getConstituencyResults controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async createElectionOnBlockchain(req: Request, res: Response): Promise<void> {
    try {
      const { electionId } = req.body;

      if (!electionId) {
        res.status(400).json({
          success: false,
          message: 'Election ID is required'
        });
        return;
      }

      const result = await votingService.createElectionOnBlockchain(electionId);
      
      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error in createElectionOnBlockchain controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async endElection(req: Request, res: Response): Promise<void> {
    try {
      const { electionId } = req.body;

      if (!electionId) {
        res.status(400).json({
          success: false,
          message: 'Election ID is required'
        });
        return;
      }

      const result = await votingService.endElectionOnBlockchain(electionId);
      
      if (result.success) {
        res.status(200).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('Error in endElection controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async verifyVote(req: Request, res: Response): Promise<void> {
    try {
      const { electionId, voterId } = req.params;

      if (!electionId || !voterId) {
        res.status(400).json({
          success: false,
          message: 'Election ID and voter ID are required'
        });
        return;
      }

      const result = await votingService.verifyVote(electionId, voterId);
      res.status(200).json(result);
    } catch (error) {
      console.error('Error in verifyVote controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  async getBlockchainStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await votingService.getBlockchainStats();
      res.status(200).json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('Error in getBlockchainStats controller:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}