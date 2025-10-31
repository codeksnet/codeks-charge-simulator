/**
 * Basic Usage Example
 * 
 * This example demonstrates how to create a simple charge point,
 * connect to an OCPP server, and perform basic operations.
 */

import { ChargePoint, createLogger } from '@ocpp-simulator/core';

async function main() {
  // Create a logger
  const logger = createLogger({
    level: 'info',
    pretty: true,
  });

  // Create a charge point
  const chargePoint = new ChargePoint(
    {
      chargePointId: 'CP001',
      chargePointVendor: 'MyCompany',
      chargePointModel: 'FastCharger-X1',
      chargePointSerialNumber: 'FC-001-2024',
      firmwareVersion: '1.0.0',
      numberOfConnectors: 2,
    },
    {
      url: 'ws://localhost:9000',
      chargePointId: 'CP001',
    },
    logger
  );

  // Listen to events
  chargePoint.on('connected', () => {
    logger.info('Charge point connected!');
  });

  chargePoint.on('disconnected', () => {
    logger.info('Charge point disconnected');
  });

  chargePoint.on('error', (error: Error) => {
    logger.error({ error }, 'Error occurred');
  });

  try {
    // Connect to the server
    logger.info('Connecting to OCPP server...');
    await chargePoint.connect();

    // Send BootNotification
    logger.info('Sending BootNotification...');
    const bootResponse = await chargePoint.boot();
    logger.info({ bootResponse }, 'Boot response received');

    if (bootResponse.status !== 'Accepted') {
      throw new Error(`Boot rejected: ${bootResponse.status}`);
    }

    // Simulate some operations
    logger.info('Charge point is now registered and running');
    
    // Keep running for 30 seconds
    await new Promise((resolve) => setTimeout(resolve, 30000));

    // Disconnect
    logger.info('Disconnecting...');
    chargePoint.disconnect();
  } catch (error) {
    logger.error({ error }, 'Failed to run charge point');
    process.exit(1);
  }
}

main().catch(console.error);

