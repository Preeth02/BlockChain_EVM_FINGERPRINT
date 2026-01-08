// scripts/migrateFingerprintsToEncrypted.ts
/**
 * Migration script to convert old bcrypt fingerprint hashes to new encrypted format
 * 
 * IMPORTANT: This script requires you to have a mapping of voter IDs to their 
 * original fingerprint IDs. Since bcrypt is one-way, you cannot reverse it.
 * 
 * OPTIONS:
 * 1. If you have the original fingerprint IDs stored somewhere, use them
 * 2. Re-enroll all users with the new encryption system
 * 3. Keep both systems working (which the updated code above does)
 */

import prisma from '../prisma.js';
import bcrypt from 'bcryptjs';
import { encryptFingerprintId } from "../utils/fingerprintEncryption.js";

async function migrateFingerprintsToEncrypted() {
  console.log('🔄 Starting fingerprint migration...\n');

  try {
    // Get all voters with fingerprint hashes
    const voters = await prisma.voter.findMany({
      where: {
        fingerprintHash: { not: null }
      }
    });

    console.log(`📊 Found ${voters.length} voters with fingerprints\n`);

    let migratedCount = 0;
    let alreadyEncryptedCount = 0;
    let skippedCount = 0;

    for (const voter of voters) {
      if (!voter.fingerprintHash) continue;

      // Check if already in encrypted format (contains ':')
      if (voter.fingerprintHash.includes(':')) {
        console.log(`✓ ${voter.fullName}: Already encrypted`);
        alreadyEncryptedCount++;
        continue;
      }

      // This is a bcrypt hash - we cannot reverse it
      console.log(`⚠️  ${voter.fullName}: Has bcrypt hash (cannot auto-migrate)`);
      console.log(`   → User needs to re-enroll their fingerprint`);
      skippedCount++;
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Migration Summary:');
    console.log('='.repeat(60));
    console.log(`✅ Already encrypted:     ${alreadyEncryptedCount}`);
    console.log(`⚠️  Needs re-enrollment:  ${skippedCount}`);
    console.log(`📝 Total processed:       ${voters.length}`);
    console.log('='.repeat(60));

    if (skippedCount > 0) {
      console.log('\n⚠️  ACTION REQUIRED:');
      console.log(`${skippedCount} users need to re-enroll their fingerprints.`);
      console.log('The system will continue to work with their old bcrypt hashes,');
      console.log('but for better security, ask them to re-register.\n');
    }

  } catch (error: any) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateFingerprintsToEncrypted()
    .then(() => {
      console.log('✅ Migration completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error);
      process.exit(1);
    });
}

export default migrateFingerprintsToEncrypted;