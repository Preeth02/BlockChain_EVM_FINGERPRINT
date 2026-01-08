// src/controllers/fingerprint.controller.ts
import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";

// Track active port to prevent conflicts
let activePort: SerialPort | null = null;
let portLock = false;

// Get the correct port path
const getPortPath = (): string => {
  const portPath = process.env.FINGERPRINT_PORT || process.env.ARDUINO_PORT || "COM3";
  console.log(`📌 Using fingerprint sensor port: ${portPath}`);
  return portPath;
};

// Force close any existing port
const forceClosePort = async (): Promise<void> => {
  if (activePort && activePort.isOpen) {
    try {
      await new Promise<void>((resolve) => {
        activePort!.close((err) => {
          if (err) console.warn("⚠️ Error closing port:", err.message);
          resolve();
        });
      });
      console.log("🔒 Port closed successfully");
    } catch (err) {
      console.warn("⚠️ Force close failed:", err);
    }
  }
  activePort = null;
  portLock = false;
};

// Wait for port lock
const acquirePortLock = async (maxWaitMs = 5000): Promise<boolean> => {
  const startTime = Date.now();
  while (portLock) {
    if (Date.now() - startTime > maxWaitMs) {
      console.error("❌ Port lock timeout - forcing release");
      await forceClosePort();
      return false;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  portLock = true;
  return true;
};

// Release port lock
const releasePortLock = () => {
  portLock = false;
};

// Wait for Arduino to be ready after reset
const waitForArduinoReady = (parser: ReadlineParser): Promise<void> => {
  return new Promise((resolve) => {
    let readyReceived = false;
    
    const readyHandler = (data: string) => {
      const trimmed = data.trim();
      console.log(`📥 Arduino startup: ${trimmed}`);
      
      if (trimmed === "SYSTEM:READY" && !readyReceived) {
        readyReceived = true;
        parser.removeListener("data", readyHandler);
        console.log("✅ Arduino is ready!");
        resolve();
      }
    };
    
    parser.on("data", readyHandler);
    
    // Fallback timeout
    setTimeout(() => {
      if (!readyReceived) {
        console.log("⚠️ Timeout waiting for READY, proceeding anyway");
        parser.removeListener("data", readyHandler);
        resolve();
      }
    }, 4000);
  });
};

// Helper function to wait for specific response patterns
const waitForResponse = (
  parser: ReadlineParser,
  successPattern: string,
  errorPattern: string = "ERROR",
  timeout: number = 30000
): Promise<{ success: boolean; data: string; message: string }> => {
  return new Promise((resolve, reject) => {
    const responses: string[] = [];
    let resolved = false;

    const timeoutId = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.error(`⏰ Timeout waiting for response. Received: ${responses.join(", ")}`);
        reject(new Error(`Timeout - Sensor did not respond. Last messages: ${responses.slice(-3).join(", ") || "none"}`));
      }
    }, timeout);

    const dataHandler = (data: string) => {
      const trimmedData = data.trim();
      console.log(`📥 Arduino: ${trimmedData}`);
      responses.push(trimmedData);

      if (trimmedData.startsWith(successPattern) && !resolved) {
        resolved = true;
        clearTimeout(timeoutId);
        parser.removeListener("data", dataHandler);
        resolve({ success: true, data: trimmedData, message: trimmedData });
      } else if (trimmedData.startsWith(errorPattern) && !resolved) {
        resolved = true;
        clearTimeout(timeoutId);
        parser.removeListener("data", dataHandler);
        resolve({ success: false, data: trimmedData, message: trimmedData });
      }
    };

    parser.on("data", dataHandler);
  });
};

// Open port with retry logic
const openPort = async (portPath: string): Promise<SerialPort> => {
  // Force close any existing port first
  await forceClosePort();

  // Acquire lock
  const lockAcquired = await acquirePortLock();
  if (!lockAcquired) {
    throw new Error("Could not acquire port lock");
  }

  const port = new SerialPort({
    path: portPath,
    baudRate: 9600,
    autoOpen: false,
  });

  await new Promise<void>((resolve, reject) => {
    port.open((err) => {
      if (err) {
        console.error(`❌ Failed to open port: ${err.message}`);
        releasePortLock();
        reject(err);
      } else {
        console.log(`✅ Port opened successfully`);
        activePort = port;
        resolve();
      }
    });
  });

  return port;
};

// Safe close port
const closePort = async (port: SerialPort | null): Promise<void> => {
  if (port && port.isOpen) {
    await new Promise<void>((resolve) => {
      port.close((err) => {
        if (err) console.warn("⚠️ Error closing port:", err.message);
        resolve();
      });
    });
  }
  activePort = null;
  releasePortLock();
};

// Check sensor status
export const checkStatus = async (req: any, res: any) => {
  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    // Wait for Arduino to be ready
    await waitForArduinoReady(parser);

    console.log("📤 Sending STATUS command");
    port.write("STATUS\n");

    const result = await waitForResponse(parser, "STATUS:", "ERROR", 5000);

    await closePort(port);

    if (result.success && result.data.includes("OK")) {
      return res.json({
        success: true,
        message: "Fingerprint sensor connected and ready",
        status: result.data,
      });
    } else {
      return res.status(500).json({
        success: false,
        message: "Sensor connected but not responding correctly",
        status: result.data,
      });
    }
  } catch (err: any) {
    console.error("❌ Status check failed:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: `Sensor not available: ${err.message}`,
    });
  }
};

// Enroll fingerprint
export const enrollFingerprint = async (req: any, res: any) => {
  const { voterId } = req.body;

  if (!voterId) {
    return res.status(400).json({
      success: false,
      message: "Missing voterId",
    });
  }

  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    console.log(`🟢 Starting enrollment for voter: ${voterId}`);

    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    // Wait for Arduino to be ready
    console.log("⏳ Waiting for Arduino to boot...");
    await waitForArduinoReady(parser);

    console.log("📤 Sending ENROLL command");
    port.write("ENROLL\n");

    // Wait for enrollment to complete (with longer timeout for user interaction)
    const result = await waitForResponse(parser, "ENROLL:SUCCESS", "ERROR", 45000);

    await closePort(port);

    if (result.success) {
      // Extract fingerprint ID from response: "ENROLL:SUCCESS:ID:1"
      const match = result.data.match(/ID:(\d+)/);
      const fingerprintId = match ? parseInt(match[1]) : null;

      console.log(`✅ Enrollment successful! Fingerprint ID: ${fingerprintId}`);

      return res.json({
        success: true,
        fingerprintId,
        message: "Fingerprint enrolled successfully",
      });
    } else {
      console.error(`❌ Enrollment failed: ${result.message}`);
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }
  } catch (err: any) {
    console.error("❌ Enrollment error:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: `Enrollment failed: ${err.message}`,
    });
  }
};

// Verify fingerprint
export const verifyFingerprint = async (req: any, res: any) => {
  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    console.log(`🔍 Starting fingerprint verification`);

    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    // Wait for Arduino to be ready
    console.log("⏳ Waiting for Arduino to boot...");
    await waitForArduinoReady(parser);

    console.log("📤 Sending VERIFY command");
    port.write("VERIFY\n");

    // Wait for verification result
    const result = await waitForResponse(parser, "VERIFY:MATCH", "VERIFY:NO_MATCH", 20000);

    await closePort(port);

    if (result.success && result.data.includes("VERIFY:MATCH")) {
      // Extract ID and confidence: "VERIFY:MATCH:ID:1:CONFIDENCE:95"
      const idMatch = result.data.match(/ID:(\d+)/);
      const confMatch = result.data.match(/CONFIDENCE:(\d+)/);

      const fingerprintId = idMatch ? parseInt(idMatch[1]) : null;
      const confidence = confMatch ? parseInt(confMatch[1]) : 0;

      console.log(`✅ Verification successful! ID: ${fingerprintId}, Confidence: ${confidence}%`);

      return res.json({
        success: true,
        fingerprintId,
        confidence,
        message: "Fingerprint verified successfully",
      });
    } else {
      console.log(`❌ No fingerprint match found`);
      return res.status(401).json({
        success: false,
        message: "Fingerprint not recognized",
      });
    }
  } catch (err: any) {
    console.error("❌ Verification error:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: `Verification failed: ${err.message}`,
    });
  }
};

// Get template count
export const getTemplateCount = async (req: any, res: any) => {
  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    await waitForArduinoReady(parser);

    console.log("📤 Sending COUNT command");
    port.write("COUNT\n");

    const result = await waitForResponse(parser, "COUNT:", "ERROR", 5000);

    await closePort(port);

    if (result.success) {
      const match = result.data.match(/COUNT:(\d+)/);
      const count = match ? parseInt(match[1]) : 0;

      return res.json({
        success: true,
        count,
        message: `${count} fingerprints stored`,
      });
    } else {
      return res.status(500).json({
        success: false,
        message: "Failed to get template count",
      });
    }
  } catch (err: any) {
    console.error("❌ Count error:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// Delete fingerprint by ID
export const deleteFingerprint = async (req: any, res: any) => {
  const { fingerprintId } = req.params;

  if (!fingerprintId) {
    return res.status(400).json({
      success: false,
      message: "Missing fingerprintId",
    });
  }

  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    await waitForArduinoReady(parser);

    console.log(`📤 Sending DELETE:${fingerprintId} command`);
    port.write(`DELETE:${fingerprintId}\n`);

    const result = await waitForResponse(parser, "DELETE:SUCCESS", "DELETE:FAILED", 5000);

    await closePort(port);

    if (result.success) {
      return res.json({
        success: true,
        message: `Fingerprint ${fingerprintId} deleted successfully`,
      });
    } else {
      return res.status(400).json({
        success: false,
        message: `Failed to delete fingerprint ${fingerprintId}`,
      });
    }
  } catch (err: any) {
    console.error("❌ Delete error:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// Delete all fingerprints
export const deleteAllFingerprints = async (req: any, res: any) => {
  let port: SerialPort | null = null;

  try {
    const portPath = getPortPath();
    port = await openPort(portPath);
    const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

    await waitForArduinoReady(parser);

    console.log("📤 Sending DELETE_ALL command");
    port.write("DELETE_ALL\n");

    const result = await waitForResponse(parser, "DELETE_ALL:SUCCESS", "ERROR", 5000);

    await closePort(port);

    if (result.success) {
      return res.json({
        success: true,
        message: "All fingerprints deleted successfully",
      });
    } else {
      return res.status(400).json({
        success: false,
        message: "Failed to delete all fingerprints",
      });
    }
  } catch (err: any) {
    console.error("❌ Delete all error:", err.message);
    await closePort(port);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// Force close port endpoint (for debugging)
export const forceClosePortEndpoint = async (req: any, res: any) => {
  try {
    await forceClosePort();
    return res.json({
      success: true,
      message: "Port forcefully closed and lock released",
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};