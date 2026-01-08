// scripts/testFingerprint.ts
import { getFingerprintBridge } from '../services/fingerprintBridge.js';

async function testFingerprintIntegration() {
  console.log('🔬 Testing Fingerprint Integration...\n');

  try {
    // 1. Connect to sensor
    console.log('1️⃣  Connecting to fingerprint sensor...');
    const bridge = await getFingerprintBridge();
    console.log('✅ Connected successfully!\n');

    // 2. Check status
    console.log('2️⃣  Checking sensor status...');
    const status = await bridge.getStatus();
    console.log('Status:', status);
    console.log('');

    // 3. Get template count
    console.log('3️⃣  Getting template count...');
    const count = await bridge.getTemplateCount();
    console.log('Template count:', count);
    console.log('');

    // 4. Test enrollment
    console.log('4️⃣  Testing enrollment (place finger on sensor)...');
    console.log('⏳ Waiting for finger...');
    
    bridge.on('status', (msg: string) => {
      console.log('📋', msg);
    });

    const enrollResult = await bridge.enrollFingerprint();
    console.log('Enrollment result:', enrollResult);
    console.log('');

    if (enrollResult.success) {
      // 5. Test verification
      console.log('5️⃣  Testing verification (place the same finger)...');
      console.log('⏳ Waiting for finger...');
      
      const verifyResult = await bridge.verifyFingerprint();
      console.log('Verification result:', verifyResult);
      console.log('');

      if (verifyResult.success) {
        console.log('🎉 All tests passed!');
        console.log(`📊 Matched fingerprint ID: ${verifyResult.data?.id}`);
        console.log(`📊 Confidence: ${verifyResult.data?.confidence}`);
      }
    }

    // Disconnect
    bridge.disconnect();
    process.exit(0);

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests
testFingerprintIntegration();