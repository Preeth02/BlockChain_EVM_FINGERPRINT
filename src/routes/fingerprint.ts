// src/routes/fingerprint.ts
import express from 'express';
import prisma from '../prisma.js';
import { signVoterToken } from '../utils/jwt.js';
import * as fingerprintController from '../controllers/fingerprint.controller.js';
import { 
  encryptFingerprintId, 
  verifyFingerprintId 
} from '../utils/fingerprintEncryption.js';

const router = express.Router();

/**
 * Check if fingerprint sensor is connected
 */
router.get('/status', fingerprintController.checkStatus);

/**
 * Force close port (debugging endpoint)
 */
router.post('/force-close', fingerprintController.forceClosePortEndpoint);

/**
 * Enroll a new fingerprint for a voter
 * Stores encrypted fingerprint ID in database
 */
router.post('/enroll', async (req, res) => {
  try {
    const { voterId } = req.body;

    if (!voterId) {
      return res.status(400).json({
        success: false,
        message: 'Voter ID is required'
      });
    }

    // Allow test/temp voter IDs for testing purposes
    const isTestVoter = voterId.startsWith('TEST_') || voterId.startsWith('TEMP_');
    
    if (!isTestVoter) {
      // Check if voter exists in database for real voter IDs
      const voter = await prisma.voter.findUnique({ where: { id: voterId } });
      if (!voter) {
        return res.status(404).json({
          success: false,
          message: 'Voter not found'
        });
      }

      // Check if voter already has a fingerprint
      if (voter.fingerprintHash) {
        return res.status(400).json({
          success: false,
          message: 'Voter already has a fingerprint registered. Delete the old one first.'
        });
      }
    } else {
      console.log(`⚠️ Test mode: Allowing temporary voter ID: ${voterId}`);
    }

    // Create a custom response handler to intercept the controller result
    const customRes = {
      json: async (data: any) => {
        if (!data.success) {
          return res.status(400).json(data);
        }

        // If this is a test voter, just return the result without saving to DB
        if (isTestVoter) {
          console.log(`✅ Test enrollment - Fingerprint ID: ${data.fingerprintId}`);
          return res.json({
            ...data,
            testMode: true,
            note: 'Test enrollment - not saved to database'
          });
        }

        // For real voters, encrypt and store in database
        try {
          const fingerprintId = data.fingerprintId;
          
          // Encrypt the fingerprint ID
          const encryptedFingerprint = encryptFingerprintId(fingerprintId);
          
          console.log(`🔐 Encrypting fingerprint ID ${fingerprintId} for voter ${voterId}`);

          // Update voter with encrypted fingerprint
          await prisma.voter.update({
            where: { id: voterId },
            data: { fingerprintHash: encryptedFingerprint }
          });

          console.log(`✅ Fingerprint enrolled and encrypted successfully`);
          
          return res.json({
            success: true,
            message: 'Fingerprint enrolled and stored securely',
            fingerprintId: data.fingerprintId
          });
        } catch (dbError: any) {
          console.error('❌ Database error:', dbError);
          return res.status(500).json({
            success: false,
            message: 'Fingerprint enrolled but failed to save to database: ' + dbError.message
          });
        }
      },
      status: (code: number) => ({
        json: (data: any) => res.status(code).json(data)
      })
    };

    // Call the enrollment controller
    await fingerprintController.enrollFingerprint(req, customRes);

  } catch (error: any) {
    console.error('❌ Enrollment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Enrollment failed'
    });
  }
});

/**
 * Verify fingerprint and authenticate voter
 * Decrypts stored fingerprint IDs to compare with scanned fingerprint
 */
router.post('/verify', async (req, res) => {
  try {
    // Create a custom response handler
    const customRes = {
      json: async (data: any) => {
        if (!data.success || !data.fingerprintId) {
          return res.status(401).json({
            success: false,
            message: data.message || 'Fingerprint verification failed'
          });
        }

        const scannedFingerprintId = data.fingerprintId;
        console.log(`🔍 Verifying scanned fingerprint ID: ${scannedFingerprintId}`);

        // Find all voters with fingerprints (encrypted format only)
        const voters = await prisma.voter.findMany({
          where: { 
            isRegistered: true,
            fingerprintHash: { not: null }
          }
        });

        console.log(`📊 Checking against ${voters.length} registered fingerprints`);

        // Try to match with any voter's encrypted fingerprint
        let matchedVoter = null;
        for (const voter of voters) {
          if (!voter.fingerprintHash) continue;

          try {
            // Verify if this encrypted fingerprint matches the scanned one
            if (verifyFingerprintId(scannedFingerprintId, voter.fingerprintHash)) {
              matchedVoter = voter;
              console.log(`✅ Match found: ${voter.fullName} (ID: ${voter.id})`);
              break;
            }
          } catch (error: any) {
            console.warn(`⚠️ Could not verify fingerprint for voter ${voter.id}: ${error.message}`);
            continue;
          }
        }

        if (!matchedVoter) {
          console.log(`❌ No matching voter found for fingerprint ID ${scannedFingerprintId}`);
          return res.status(401).json({
            success: false,
            message: 'Fingerprint not registered in system',
            fingerprintId: data.fingerprintId,
            confidence: data.confidence
          });
        }

        // Generate authentication token
        const token = signVoterToken({ voterId: matchedVoter.id });

        console.log(`✅ Voter authenticated: ${matchedVoter.fullName}`);

        return res.json({
          success: true,
          message: 'Authentication successful',
          confidence: data.confidence,
          token,
          voter: {
            id: matchedVoter.id,
            fullName: matchedVoter.fullName,
            location: matchedVoter.location,
            hasVoted: matchedVoter.hasVoted
          }
        });
      },
      status: (code: number) => ({
        json: (data: any) => res.status(code).json(data)
      })
    };

    // Call verification controller with custom response handler
    await fingerprintController.verifyFingerprint(req, customRes);

  } catch (error: any) {
    console.error('❌ Verification error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Verification failed'
    });
  }
});

/**
 * Get fingerprint template count
 */
router.get('/count', fingerprintController.getTemplateCount);

/**
 * Delete fingerprint from sensor (admin only)
 * Also removes from database if linked to a voter
 */
router.delete('/:fingerprintId', async (req, res) => {
  try {
    const { fingerprintId } = req.params;

    // Delete from sensor first
    const customRes = {
      json: async (data: any) => {
        if (!data.success) {
          return res.status(400).json(data);
        }

        // Find and update any voter with this fingerprint
        try {
          const voters = await prisma.voter.findMany({
            where: { fingerprintHash: { not: null } }
          });

          for (const voter of voters) {
            if (voter.fingerprintHash && verifyFingerprintId(fingerprintId, voter.fingerprintHash)) {
              await prisma.voter.update({
                where: { id: voter.id },
                data: { fingerprintHash: null }
              });
              console.log(`🗑️ Removed fingerprint from voter: ${voter.fullName}`);
              break;
            }
          }

          return res.json({
            success: true,
            message: `Fingerprint ${fingerprintId} deleted from sensor and database`
          });
        } catch (dbError) {
          console.warn('⚠️ Database cleanup warning:', dbError);
          return res.json({
            success: true,
            message: `Fingerprint ${fingerprintId} deleted from sensor (database cleanup failed)`
          });
        }
      },
      status: (code: number) => ({
        json: (data: any) => res.status(code).json(data)
      })
    };

    await fingerprintController.deleteFingerprint(req, customRes);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Delete all fingerprints (admin only)
 */
router.delete('/all/clear', async (req, res) => {
  try {
    const customRes = {
      json: async (data: any) => {
        if (!data.success) {
          return res.status(400).json(data);
        }

        // Clear all fingerprints from database
        try {
          const result = await prisma.voter.updateMany({
            where: { fingerprintHash: { not: null } },
            data: { fingerprintHash: null }
          });
          console.log(`🗑️ Cleared ${result.count} fingerprints from database`);
        } catch (dbError) {
          console.warn('⚠️ Database cleanup warning:', dbError);
        }

        return res.json({
          success: true,
          message: 'All fingerprints deleted from sensor and database'
        });
      },
      status: (code: number) => ({
        json: (data: any) => res.status(code).json(data)
      })
    };

    await fingerprintController.deleteAllFingerprints(req, customRes);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;