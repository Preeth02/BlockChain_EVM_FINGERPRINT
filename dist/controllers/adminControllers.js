import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
export class AdminController {
    // Admin login
    async login(req, res) {
        try {
            const { username, password } = req.body;
            if (!username || !password) {
                res.status(400).json({
                    success: false,
                    message: 'Username and password are required'
                });
                return;
            }
            // Check if this is the default admin (from env variables)
            const adminUsername = process.env.ADMIN_USERNAME || 'admin';
            const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
            if (username === adminUsername && password === adminPassword) {
                const token = jwt.sign({ userId: 'admin', role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '24h' });
                res.json({
                    success: true,
                    message: 'Admin login successful',
                    token,
                    admin: {
                        username: adminUsername,
                        role: 'admin'
                    }
                });
                return;
            }
            res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }
        catch (error) {
            console.error('Admin login error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
    // Get admin dashboard stats
    async getDashboardStats(req, res) {
        try {
            const totalVoters = await prisma.voter.count();
            const registeredVoters = await prisma.voter.count({
                where: { isRegistered: true }
            });
            const votedCount = await prisma.voter.count({
                where: { hasVoted: true }
            });
            const totalElections = await prisma.election.count();
            const activeElections = await prisma.election.count({
                where: { status: 'ONGOING' }
            });
            const totalCandidates = await prisma.candidate.count();
            const totalVotes = await prisma.vote.count();
            res.json({
                success: true,
                stats: {
                    voters: {
                        total: totalVoters,
                        registered: registeredVoters,
                        voted: votedCount,
                        turnout: registeredVoters > 0 ? ((votedCount / registeredVoters) * 100).toFixed(2) : 0
                    },
                    elections: {
                        total: totalElections,
                        active: activeElections
                    },
                    candidates: {
                        total: totalCandidates
                    },
                    votes: {
                        total: totalVotes
                    }
                }
            });
        }
        catch (error) {
            console.error('Dashboard stats error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}
