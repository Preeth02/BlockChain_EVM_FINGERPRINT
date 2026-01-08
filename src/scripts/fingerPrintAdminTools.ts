// scripts/fingerprintAdminTools.ts
/**
 * Admin tools for managing fingerprints in the database
 * Run with: npx tsx scripts/fingerprintAdminTools.ts [command]
 * 
 * Commands:
 *   list          - List all voters and their fingerprint status
 *   clear-legacy  - Clear all old bcrypt fingerprint hashes
 *   clear-all     - Clear ALL fingerprint hashes (use with caution!)
 *   stats         - Show statistics about fingerprint storage
 */

import prisma from '../prisma.js';
import { decryptFingerprintId } from '../utils/fingerprintEncryption.js';

async function listFingerprints() {
  console.log('📋 Listing all voters with fingerprints:\n');
  
  const voters = await prisma.voter.findMany({
    where: { fingerprintHash: { not: null } },
    orderBy: { registeredAt: 'desc' }
  });

  console.log(`Found ${voters.length} voters with fingerprints\n`);

  for (const voter of voters) {
    if (!voter.fingerprintHash) continue;

    const isEncrypted = voter.fingerprintHash.includes(':');
    let fingerprintId = 'N/A';

    if (isEncrypted) {
      try {
        fingerprintId = decryptFingerprintId(voter.fingerprintHash);
      } catch (error) {
        fingerprintId = 'Decryption failed';
      }
    } else {
      fingerprintId = 'Legacy (bcrypt)';
    }

    console.log(`${voter.voterIdentifier} | ${voter.fullName}`);
    console.log(`  └─ Format: ${isEncrypted ? '🔐 Encrypted' : '🔒 Bcrypt'}`);
    console.log(`  └─ FP ID:  ${fingerprintId}`);
    console.log(`  └─ Voted:  ${voter.hasVoted ? '✅' : '❌'}`);
    console.log('');
  }
}

async function clearLegacyFingerprints() {
  console.log('🧹 Clearing legacy bcrypt fingerprint hashes...\n');

  const voters = await prisma.voter.findMany({
    where: { fingerprintHash: { not: null } }
  });

  let clearedCount = 0;

  for (const voter of voters) {
    if (!voter.fingerprintHash) continue;

    // Only clear if it's bcrypt (no ':' in the hash)
    if (!voter.fingerprintHash.includes(':')) {
      await prisma.voter.update({
        where: { id: voter.id },
        data: { fingerprintHash: null }
      });
      console.log(`✓ Cleared: ${voter.fullName} (${voter.voterIdentifier})`);
      clearedCount++;
    }
  }

  console.log(`\n✅ Cleared ${clearedCount} legacy fingerprint hashes`);
}

async function clearAllFingerprints() {
  console.log('⚠️  WARNING: This will clear ALL fingerprint hashes!\n');
  
  // Safety check
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const answer = await new Promise<string>((resolve) => {
    rl.question('Type "CONFIRM" to proceed: ', resolve);
  });

  rl.close();

  if (answer !== 'CONFIRM') {
    console.log('❌ Aborted');
    return;
  }

  const result = await prisma.voter.updateMany({
    where: { fingerprintHash: { not: null } },
    data: { fingerprintHash: null }
  });

  console.log(`\n✅ Cleared ${result.count} fingerprint hashes`);
}

async function showStats() {
  console.log('📊 Fingerprint Statistics:\n');

  const totalVoters = await prisma.voter.count();
  const votersWithFingerprint = await prisma.voter.count({
    where: { fingerprintHash: { not: null } }
  });

  const voters = await prisma.voter.findMany({
    where: { fingerprintHash: { not: null } }
  });

  let encryptedCount = 0;
  let bcryptCount = 0;

  for (const voter of voters) {
    if (!voter.fingerprintHash) continue;
    
    if (voter.fingerprintHash.includes(':')) {
      encryptedCount++;
    } else {
      bcryptCount++;
    }
  }

  console.log('='.repeat(50));
  console.log(`Total voters:              ${totalVoters}`);
  console.log(`With fingerprint:          ${votersWithFingerprint}`);
  console.log(`  ├─ Encrypted format:     ${encryptedCount} 🔐`);
  console.log(`  └─ Legacy bcrypt:        ${bcryptCount} 🔒`);
  console.log(`Without fingerprint:       ${totalVoters - votersWithFingerprint}`);
  console.log('='.repeat(50));
  console.log(`Coverage:                  ${((votersWithFingerprint / totalVoters) * 100).toFixed(1)}%`);
  console.log('='.repeat(50));
}

async function main() {
  const command = process.argv[2];

  if (!command) {
    console.log('Usage: npx tsx scripts/fingerprintAdminTools.ts [command]\n');
    console.log('Commands:');
    console.log('  list          - List all voters and their fingerprint status');
    console.log('  clear-legacy  - Clear all old bcrypt fingerprint hashes');
    console.log('  clear-all     - Clear ALL fingerprint hashes (use with caution!)');
    console.log('  stats         - Show statistics about fingerprint storage');
    process.exit(1);
  }

  try {
    switch (command) {
      case 'list':
        await listFingerprints();
        break;
      case 'clear-legacy':
        await clearLegacyFingerprints();
        break;
      case 'clear-all':
        await clearAllFingerprints();
        break;
      case 'stats':
        await showStats();
        break;
      default:
        console.log(`❌ Unknown command: ${command}`);
        process.exit(1);
    }
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}