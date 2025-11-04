/**
 * Charging Session Example
 * 
 * This example demonstrates a complete charging session:
 * 1. Connect and boot
 * 2. Authorize an ID tag
 * 3. Start a transaction
 * 4. Simulate charging with meter values
 * 5. Stop the transaction
 * 
 * This example also shows how to listen to connector status changes
 * including PREPARING, CHARGING, FINISHING states and transaction events.
 */

import { ChargePoint, createLogger } from '@ocpp-simulator/core';

async function main() {
  const logger = createLogger({ level: 'info', pretty: true });

  const chargePoint = new ChargePoint(
    {
      chargePointId: 'CP002',
      chargePointVendor: 'MyCompany',
      chargePointModel: 'FastCharger-X1',
      numberOfConnectors: 2,
    },
    {
      url: 'ws://localhost:9000',
      chargePointId: 'CP002',
    },
    logger
  );

  // Setup event listeners for connector status changes
  chargePoint.on('connectorStatusChanged', (event: any) => {
    logger.info(
      { 
        connectorId: event.connectorId,
        oldStatus: event.oldStatus,
        newStatus: event.newStatus 
      },
      `🔌 Connector ${event.connectorId} status changed: ${event.oldStatus} → ${event.newStatus}`
    );
  });

  chargePoint.on('transactionStarted', (event: any) => {
    logger.info(
      { 
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        idTag: event.idTag
      },
      `⚡ Transaction started on Connector ${event.connectorId}`
    );
  });

  chargePoint.on('transactionStopped', (event: any) => {
    logger.info(
      { 
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        meterStop: event.meterStop
      },
      `⏹ Transaction stopped on Connector ${event.connectorId}`
    );
  });

  try {
    // Step 1: Connect and boot
    logger.info('Step 1: Connecting and booting...');
    await chargePoint.connect();
    const bootResponse = await chargePoint.boot();
    
    if (bootResponse.status !== 'Accepted') {
      throw new Error('Boot not accepted');
    }
    logger.info('✓ Connected and booted');

    // Step 2: Authorize
    logger.info('\nStep 2: Authorizing ID tag...');
    const idTag = 'RFID-12345';
    const authResponse = await chargePoint.authorize(idTag);
    
    if (authResponse.idTagInfo.status !== 'Accepted') {
      throw new Error(`Authorization failed: ${authResponse.idTagInfo.status}`);
    }
    logger.info('✓ ID tag authorized');

    // Step 3: Start transaction on connector 1
    logger.info('\nStep 3: Starting transaction...');
    const connectorId = 1;
    const transactionId = await chargePoint.startTransaction(
      connectorId,
      idTag,
      0 // Starting meter value
    );
    logger.info({ transactionId }, '✓ Transaction started');

    // Step 4: Simulate charging for 30 seconds
    logger.info('\nStep 4: Simulating charging...');
    const connector = chargePoint.getConnector(connectorId);
    const chargingDuration = 30; // seconds
    const powerWatts = 7400; // 7.4 kW
    const intervalSeconds = 10;

    for (let i = 0; i < chargingDuration / intervalSeconds; i++) {
      // Calculate energy consumed (Wh)
      const energyWh = (powerWatts * intervalSeconds) / 3600;
      const currentMeterValue = connector.getCurrentMeterValue() + energyWh;
      
      connector.updateMeterValue(currentMeterValue);
      
      // Send meter values
      await chargePoint.sendMeterValues(connectorId, transactionId);
      
      logger.info(
        { meterValue: currentMeterValue.toFixed(2), energyConsumed: connector.getEnergyConsumed() },
        'Meter values sent'
      );

      if (i < chargingDuration / intervalSeconds - 1) {
        await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
      }
    }
    
    logger.info('✓ Charging simulation complete');

    // Step 5: Stop transaction
    logger.info('\nStep 5: Stopping transaction...');
    await chargePoint.stopTransaction(connectorId, 'Local');
    logger.info('✓ Transaction stopped');

    // Summary
    const energyDelivered = connector.getEnergyConsumed();
    logger.info(
      { energyDelivered: energyDelivered.toFixed(2) },
      '\n✓ Charging session completed successfully'
    );

    // Wait a bit before disconnecting
    await new Promise((resolve) => setTimeout(resolve, 2000));

    chargePoint.disconnect();
  } catch (error) {
    logger.error({ error }, 'Charging session failed');
    chargePoint.disconnect();
    process.exit(1);
  }
}

main().catch(console.error);

