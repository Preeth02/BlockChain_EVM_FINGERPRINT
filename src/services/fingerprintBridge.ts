// src/services/fingerprintBridge.ts
import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import EventEmitter from 'events';

interface FingerprintResponse {
  success: boolean;
  message: string;
  data?: {
    id?: number;
    confidence?: number;
    template?: string;
  };
}

export class FingerprintBridge extends EventEmitter {
  private port: SerialPort | null = null;
  private parser: ReadlineParser | null = null;
  private isReady = false;
  private responseQueue: Array<(response: FingerprintResponse) => void> = [];

  constructor(private portPath: string = '/dev/ttyUSB0', private baudRate: number = 9600) {
    super();
  }

  /**
   * Initialize connection to Arduino
   */
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.port = new SerialPort({
          path: this.portPath,
          baudRate: this.baudRate,
        });

        this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

        this.port.on('open', () => {
          console.log('✅ Arduino fingerprint sensor connected');
          this.isReady = true;
          resolve();
        });

        this.port.on('error', (err) => {
          console.error('❌ Serial port error:', err);
          reject(err);
        });

        // Listen for responses from Arduino
        this.parser?.on('data', (line: string) => {
          this.handleArduinoResponse(line.trim());
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Handle responses from Arduino
   */
  private handleArduinoResponse(line: string): void {
    console.log('Arduino:', line);

    // Parse Arduino responses
    if (line.startsWith('SYSTEM:READY')) {
      this.emit('ready');
    } else if (line.startsWith('ENROLL:SUCCESS:ID:')) {
      const id = parseInt(line.split(':')[3]);
      this.resolveResponse({ success: true, message: 'Enrollment successful', data: { id } });
    } else if (line.startsWith('VERIFY:MATCH:ID:')) {
      const parts = line.split(':');
      const id = parseInt(parts[3]);
      const confidence = parseInt(parts[5]);
      this.resolveResponse({ success: true, message: 'Match found', data: { id, confidence } });
    } else if (line.startsWith('VERIFY:NO_MATCH')) {
      this.resolveResponse({ success: false, message: 'No fingerprint match found' });
    } else if (line.startsWith('ERROR:')) {
      const errorMsg = line.substring(6);
      this.resolveResponse({ success: false, message: errorMsg });
    } else if (line.startsWith('ENROLL:PLACE_FINGER') || line.startsWith('VERIFY:PLACE_FINGER')) {
      this.emit('status', line);
    }
  }

  /**
   * Resolve pending response callback
   */
  private resolveResponse(response: FingerprintResponse): void {
    const callback = this.responseQueue.shift();
    if (callback) {
      callback(response);
    }
  }

  /**
   * Send command to Arduino and wait for response
   */
  private sendCommand(command: string): Promise<FingerprintResponse> {
    return new Promise((resolve, reject) => {
      if (!this.isReady || !this.port) {
        reject(new Error('Fingerprint sensor not connected'));
        return;
      }

      this.responseQueue.push(resolve);

      this.port.write(command + '\n', (err) => {
        if (err) {
          this.responseQueue.pop();
          reject(err);
        }
      });

      // Timeout after 30 seconds
      setTimeout(() => {
        const index = this.responseQueue.indexOf(resolve);
        if (index > -1) {
          this.responseQueue.splice(index, 1);
          reject(new Error('Fingerprint operation timeout'));
        }
      }, 30000);
    });
  }

  /**
   * Enroll a new fingerprint
   */
  async enrollFingerprint(): Promise<FingerprintResponse> {
    console.log('📌 Starting fingerprint enrollment...');
    return this.sendCommand('ENROLL');
  }

  /**
   * Verify a fingerprint
   */
  async verifyFingerprint(): Promise<FingerprintResponse> {
    console.log('🔍 Verifying fingerprint...');
    return this.sendCommand('VERIFY');
  }

  /**
   * Get sensor status
   */
  async getStatus(): Promise<FingerprintResponse> {
    return this.sendCommand('STATUS');
  }

  /**
   * Get template count
   */
  async getTemplateCount(): Promise<FingerprintResponse> {
    return this.sendCommand('COUNT');
  }

  /**
   * Delete fingerprint by ID
   */
  async deleteFingerprint(id: number): Promise<FingerprintResponse> {
    return this.sendCommand(`DELETE:${id}`);
  }

  /**
   * Delete all fingerprints
   */
  async deleteAllFingerprints(): Promise<FingerprintResponse> {
    return this.sendCommand('DELETE_ALL');
  }

  /**
   * Disconnect from Arduino
   */
  disconnect(): void {
    if (this.port && this.port.isOpen) {
      this.port.close();
      this.isReady = false;
      console.log('🔌 Arduino fingerprint sensor disconnected');
    }
  }
}

// Singleton instance
let fingerprintBridgeInstance: FingerprintBridge | null = null;

/**
 * Get or create fingerprint bridge instance
 * @returns {Promise<FingerprintBridge>} Fingerprint bridge instance
 */
export async function getFingerprintBridge(): Promise<FingerprintBridge> {
  if (!fingerprintBridgeInstance) {
    const portPath = process.env.ARDUINO_PORT || '/dev/ttyUSB0';
    fingerprintBridgeInstance = new FingerprintBridge(portPath);
    await fingerprintBridgeInstance.connect();
  }
  return fingerprintBridgeInstance;
}

// Export as default as well for compatibility
export default {
  FingerprintBridge,
  getFingerprintBridge
};