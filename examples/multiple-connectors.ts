/**
 * Multiple Connectors Example
 * 
 * This example demonstrates managing multiple connectors simultaneously.
 */

import { ChargePoint, createLogger } from '@ocpp-simulator/core';

async function main() {
  const logger = createLogger({ level: 'info', pretty: true });

  const chargePoint = new ChargePoint(
    {
      chargePointId: 'CP004',
      chargePointVendor: 'MyCompany',
      chargePointModel: 'DualCharger-Z2',
      numberOfConnectors: 4, // 4 connectors
    },
    {
      url: 'ws://localhost:9000',
      chargePointId: 'CP004',
    },
    logger
  );

  try {
    // Connect and boot
    await chargePoint.connect();
    await chargePoint.boot();
    logger.info('✓ Charge point ready with 4 connectors');

    // Get all connectors
    const connectors = chargePoint.getConnectors();
    logger.info(`Available connectors: ${connectors.map(c => c.id).join(', ')}`);

    // Start transactions on multiple connectors simultaneously
    const transactions = [];

    // Connector 1
    logger.info('\nStarting transaction on connector 1...');
    await chargePoint.authorize('USER-A');
    const tx1 = await chargePoint.startTransaction(1, 'USER-A');
    transactions.push({ id: tx1, connectorId: 1, user: 'USER-A' });

    // Connector 2
    logger.info('Starting transaction on connector 2...');
    await chargePoint.authorize('USER-B');
    const tx2 = await chargePoint.startTransaction(2, 'USER-B');
    transactions.push({ id: tx2, connectorId: 2, user: 'USER-B' });

    // Connector 3
    logger.info('Starting transaction on connector 3...');
    await chargePoint.authorize('USER-C');
    const tx3 = await chargePoint.startTransaction(3, 'USER-C');
    transactions.push({ id: tx3, connectorId: 3, user: 'USER-C' });

    logger.info('\n✓ Three simultaneous charging sessions started');

    // Simulate charging for 30 seconds
    logger.info('\nSimulating charging on all connectors...');
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 10000));

      // Update and send meter values for all active transactions
      for (const tx of transactions) {
        const connector = chargePoint.getConnector(tx.connectorId);
        const energyWh = (7400 * 10) / 3600; // 7.4 kW for 10 seconds
        connector.updateMeterValue(connector.getCurrentMeterValue() + energyWh);
        
        await chargePoint.sendMeterValues(tx.connectorId, tx.id);
        logger.info(
          { 
            connector: tx.connectorId, 
            user: tx.user,
            energy: connector.getEnergyConsumed().toFixed(2) 
          },
          'Meter values sent'
        );
      }
    }

    // Stop all transactions
    logger.info('\nStopping all transactions...');
    for (const tx of transactions) {
      await chargePoint.stopTransaction(tx.connectorId);
      const connector = chargePoint.getConnector(tx.connectorId);
      logger.info(
        {
          connector: tx.connectorId,
          user: tx.user,
          totalEnergy: connector.getEnergyConsumed().toFixed(2),
        },
        'Transaction stopped'
      );
    }

    logger.info('\n✓ All charging sessions completed');

    // Check connector 4 is still available
    const connector4 = chargePoint.getConnector(4);
    logger.info(`Connector 4 status: ${connector4.status}`);

    await new Promise((resolve) => setTimeout(resolve, 2000));
    chargePoint.disconnect();
  } catch (error) {
    logger.error({ error }, 'Example failed');
    chargePoint.disconnect();
    process.exit(1);
  }
}

main().catch(console.error);

