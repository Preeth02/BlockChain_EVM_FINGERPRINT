// src/utils/fingerprintEncryption.ts
import crypto from 'crypto';

// Use environment variable or default key (CHANGE THIS IN PRODUCTION!)
const ENCRYPTION_KEY = process.env.FINGERPRINT_ENCRYPTION_KEY || 'your-32-character-secret-key!!';
const ALGORITHM = 'aes-256-cbc';

/**
 * Ensure the encryption key is exactly 32 bytes (256 bits)
 */
const getEncryptionKey = (): Buffer => {
  const key = Buffer.from(ENCRYPTION_KEY);
  if (key.length !== 32) {
    // Hash the key to get exactly 32 bytes
    return crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();
  }
  return key;
};

/**
 * Encrypt fingerprint ID to store in database
 * Returns: "iv:encryptedData" format
 */
export const encryptFingerprintId = (fingerprintId: number | string): string => {
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(16); // Initialization vector
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(fingerprintId.toString(), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // Return IV + encrypted data (we need IV to decrypt)
    return `${iv.toString('hex')}:${encrypted}`;
  } catch (error: any) {
    console.error('❌ Encryption error:', error.message);
    throw new Error('Failed to encrypt fingerprint ID');
  }
};

/**
 * Decrypt encrypted fingerprint ID from database
 * Input format: "iv:encryptedData"
 * Returns: Original fingerprint ID as string
 */
export const decryptFingerprintId = (encryptedData: string): string => {
  try {
    const key = getEncryptionKey();
    
    // Split IV and encrypted data
    const parts = encryptedData.split(':');
    if (parts.length !== 2) {
      throw new Error('Invalid encrypted data format');
    }
    
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error: any) {
    console.error('❌ Decryption error:', error.message);
    throw new Error('Failed to decrypt fingerprint ID');
  }
};

/**
 * Verify if a fingerprint ID matches the encrypted one
 * This is faster than decrypting when you just need to check equality
 */
export const verifyFingerprintId = (
  fingerprintId: number | string, 
  encryptedData: string
): boolean => {
  try {
    const decrypted = decryptFingerprintId(encryptedData);
    return decrypted === fingerprintId.toString();
  } catch (error) {
    return false;
  }
};