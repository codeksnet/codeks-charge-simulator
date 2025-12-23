/**
 * Remote Start/Stop Session Example - 120kW DC Fast Charger (Dual Connector)
 *
 * This example simulates a physical 120kW DC fast charging station with 2 connectors:
 * 1. Connect and boot the charge point (once for both connectors)
 * 2. Simulate TWO vehicles being connected (plugged in) - sends Preparing status for both
 * 3. Wait for server to send RemoteStartTransaction command for each connector
 * 4. Simulate charging with meter values (sent periodically per connector)
 * 5. Track and report State of Charge (SOC) starting from 20% per vehicle
 * 6. Wait for server to send RemoteStopTransaction command for each connector
 * 7. Complete all sessions and disconnect
 *
 * Technical Specifications:
 * - Rated Power: 120kW DC (per connector)
 * - Output Voltage: 150-1000V DC (adjustable, typical 400V)
 * - Max Output Current: 200A DC
 * - Supply Input: 3-phase AC, 400Vac
 * - Charging Protocol: OCPP 1.6J
 * - SOC Management: Dynamic via OCPP/BMS
 * - Number of Connectors: 2
 *
 * This mimics a real-world dual-port charger scenario where:
 * - Two drivers plug in their vehicles simultaneously (both at 20% SOC)
 * - The central system authorizes and starts charging remotely for each connector
 * - Each connector displays charging progress with SOC independently
 * - Charging power tapers as SOC approaches 80-90% per vehicle
 * - The central system stops the charging when complete or requested for each
 */

import { ChargePoint, createLogger, ChargePointStatus, Measurand } from '@ocpp-simulator/core';

async function main() {
  const logger = createLogger({ level: 'info', pretty: true });

  // 120kW DC Fast Charger Configuration
  const chargePoint = new ChargePoint(
    {
      chargePointId: 'CP001',
      chargePointVendor: 'SmartCharge',
      chargePointModel: 'DC-FastCharger-120kW',
      numberOfConnectors: 2,
      chargePointSerialNumber: 'DC120-2024-001',
      firmwareVersion: '2.1.0',
    },
    {
      // url: 'ws://localhost:3001/ocpp/',
      url: 'wss://api.rapid-charge.com/ocpp/',
      chargePointId: 'CP001',
    },
    logger
  );

  // DC Fast Charger Specifications
  const CHARGER_SPECS = {
    maxPower: 120000,        // 120kW in Watts
    minVoltage: 150,         // 150V DC minimum
    maxVoltage: 1000,        // 1000V DC maximum
    typicalVoltage: 400,     // 400V DC typical operating voltage
    maxCurrent: 200,         // 200A DC maximum
    supplyVoltage: 400,      // 400V AC 3-phase input
    supplyPhases: 3,
    powerFactor: 0.98,
  };

  // Per-connector state tracking
  interface ConnectorState {
    remoteTransactionStarted: boolean;
    remoteTransactionStopped: boolean;
    chargingInterval: NodeJS.Timeout | null;
    currentSoC: number;
    currentVoltage: number;
    currentCurrent: number;
  }

  const connectorStates = new Map<number, ConnectorState>();
  const batteryCapacity = 60000; // 60 kWh battery (typical for EV)

  // Initialize state for both connectors
  for (let i = 1; i <= 2; i++) {
    connectorStates.set(i, {
      remoteTransactionStarted: false,
      remoteTransactionStopped: false,
      chargingInterval: null,
      currentSoC: 20,  // Starting State of Charge at 20%
      currentVoltage: CHARGER_SPECS.typicalVoltage,
      currentCurrent: 0,
    });
  }

  // Helper to get connector state
  const getConnectorState = (connectorId: number): ConnectorState => {
    const state = connectorStates.get(connectorId);
    if (!state) throw new Error(`No state for connector ${connectorId}`);
    return state;
  };

  // Setup event listeners
  chargePoint.on('connectorStatusChanged', (event: any) => {
    // Skip connector 0 (logical connector)
    if (event.connectorId === 0) return;

    const state = getConnectorState(event.connectorId);
    logger.info(
      {
        connectorId: event.connectorId,
        oldStatus: event.oldStatus,
        newStatus: event.newStatus
      },
      `🔌 Connector ${event.connectorId}: ${event.oldStatus} → ${event.newStatus}`
    );

    // Display simulation: Show status on physical display
    if (event.newStatus === 'Preparing') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log(`║   🚗 VEHICLE CONNECTED - CONNECTOR ${event.connectorId}`.padEnd(44) + '║');
      console.log('║   DC Fast Charger - 120kW                 ║');
      console.log(`║   Battery SOC: ${state.currentSoC}%`.padEnd(44) + '║');
      console.log('║   Waiting for authorization...            ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'Charging') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log(`║   ⚡ CHARGING - CONNECTOR ${event.connectorId}`.padEnd(44) + '║');
      console.log('║   120kW DC Fast Charger                   ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'Finishing') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log(`║   ✓ CHARGING COMPLETE - CONNECTOR ${event.connectorId}`.padEnd(44) + '║');
      console.log(`║   Final SOC: ${state.currentSoC}%`.padEnd(44) + '║');
      console.log('║   Please remove connector                 ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    }
  });

  // Helper function to calculate charging power based on SOC
  // DC fast charging typically tapers power as SOC increases
  const calculateChargingPower = (soc: number): number => {
    if (soc < 20) {
      // Very low SOC: ramp up gradually
      return CHARGER_SPECS.maxPower * 0.5;
    } else if (soc < 80) {
      // Optimal charging range: full power
      return CHARGER_SPECS.maxPower;
    } else if (soc < 90) {
      // High SOC: start tapering (80-90%: reduce to 60%)
      const taper = 1 - ((soc - 80) / 10) * 0.4;
      return CHARGER_SPECS.maxPower * taper;
    } else {
      // Very high SOC: significant tapering (90-100%: reduce to 20%)
      const taper = 0.6 - ((soc - 90) / 10) * 0.4;
      return CHARGER_SPECS.maxPower * Math.max(taper, 0.2);
    }
  };

  // Helper function to send comprehensive meter values with SOC
  const sendComprehensiveMeterValues = async (
    connectorId: number,
    transactionId: number,
    energyWh: number,
    soc: number,
    powerW: number,
    voltage: number,
    current: number
  ) => {
    // Access the private client through type assertion
    // This is a workaround for the example - in production, you'd want to add this to ChargePoint
    const client = (chargePoint as any).client;
    
    const request = {
      connectorId,
      transactionId,
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: energyWh.toString(),
              measurand: Measurand.EnergyActiveImportRegister,
              unit: 'Wh',
            },
            {
              value: soc.toFixed(1),
              measurand: Measurand.SoC,
              unit: 'Percent',
            },
            {
              value: powerW.toString(),
              measurand: Measurand.PowerActiveImport,
              unit: 'W',
            },
            {
              value: voltage.toFixed(1),
              measurand: Measurand.Voltage,
              unit: 'V',
            },
            {
              value: current.toFixed(1),
              measurand: Measurand.CurrentImport,
              unit: 'A',
            },
          ],
        },
      ],
    };

    await client.call('MeterValues', request);
  };

  chargePoint.on('transactionStarted', (event: any) => {
    const state = getConnectorState(event.connectorId);
    logger.info(
      {
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        idTag: event.idTag,
        initialSoC: state.currentSoC
      },
      `⚡ Transaction ${event.transactionId} started on connector ${event.connectorId} (SOC: ${state.currentSoC}%)`
    );
    state.remoteTransactionStarted = true;

    // Start simulating DC fast charging with meter values
    const connector = chargePoint.getConnector(event.connectorId);
    const intervalSeconds = 10; // Send meter values every 10 seconds

    state.chargingInterval = setInterval(async () => {
      if (connector.hasTransaction) {
        // Calculate power based on current SOC (includes tapering)
        const powerWatts = calculateChargingPower(state.currentSoC);

        // Calculate voltage and current based on power
        // P = V * I, so I = P / V
        state.currentVoltage = CHARGER_SPECS.typicalVoltage; // In real scenario, this would vary
        state.currentCurrent = Math.min(powerWatts / state.currentVoltage, CHARGER_SPECS.maxCurrent);

        // Calculate energy consumed in this interval (Wh)
        const energyWh = (powerWatts * intervalSeconds) / 3600;
        const currentMeterValue = connector.getCurrentMeterValue() + energyWh;

        connector.updateMeterValue(currentMeterValue);

        // Update SOC based on energy delivered
        // SOC increase = (energy delivered / battery capacity) * 100
        const socIncrease = (energyWh / batteryCapacity) * 100;
        state.currentSoC = Math.min(state.currentSoC + socIncrease, 100);

        // Send comprehensive meter values to server including SOC
        const transaction = connector.transaction;
        if (transaction) {
          await sendComprehensiveMeterValues(
            event.connectorId,
            transaction.id,
            currentMeterValue,
            state.currentSoC,
            powerWatts,
            state.currentVoltage,
            state.currentCurrent
          );

          // Display simulation: Update display with charging info
          const energyDelivered = connector.getEnergyConsumed();
          const chargingTime = Math.floor((Date.now() - transaction.startTime.getTime()) / 1000);
          const minutes = Math.floor(chargingTime / 60);
          const seconds = chargingTime % 60;

          console.log('╔═══════════════════════════════════════════╗');
          console.log(`║   ⚡ CHARGING - CONNECTOR ${event.connectorId}`.padEnd(44) + '║');
          console.log('║                                           ║');
          console.log(`║   State of Charge: ${state.currentSoC.toFixed(1)}%`.padEnd(44) + '║');
          console.log(`║   Power: ${(powerWatts / 1000).toFixed(1)} kW`.padEnd(44) + '║');
          console.log(`║   Voltage: ${state.currentVoltage.toFixed(0)} V DC`.padEnd(44) + '║');
          console.log(`║   Current: ${state.currentCurrent.toFixed(1)} A`.padEnd(44) + '║');
          console.log('║                                           ║');
          console.log(`║   Energy Delivered: ${(energyDelivered / 1000).toFixed(2)} kWh`.padEnd(44) + '║');
          console.log(`║   Charging Time: ${minutes}m ${seconds}s`.padEnd(44) + '║');
          console.log('║                                           ║');
          if (state.currentSoC >= 80) {
            console.log('║   Power tapering (SOC > 80%)              ║');
          }
          console.log('╚═══════════════════════════════════════════╝\n');

          logger.info(
            {
              connectorId: event.connectorId,
              soc: state.currentSoC.toFixed(1),
              power: (powerWatts / 1000).toFixed(1),
              voltage: state.currentVoltage.toFixed(0),
              current: state.currentCurrent.toFixed(1),
              energyDelivered: (energyDelivered / 1000).toFixed(2)
            },
            `Connector ${event.connectorId} - SOC: ${state.currentSoC.toFixed(1)}%, Power: ${(powerWatts / 1000).toFixed(1)}kW`
          );
        }
      } else {
        // Transaction stopped, clear interval
        if (state.chargingInterval) {
          clearInterval(state.chargingInterval);
          state.chargingInterval = null;
        }
      }
    }, intervalSeconds * 1000);
  });

  chargePoint.on('transactionStopped', (event: any) => {
    const state = getConnectorState(event.connectorId);
    logger.info(
      {
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        meterStop: event.meterStop,
        finalSoC: state.currentSoC
      },
      `⏹ Transaction ${event.transactionId} stopped on connector ${event.connectorId} (Final SOC: ${state.currentSoC.toFixed(1)}%)`
    );
    state.remoteTransactionStopped = true;

    // Clear charging interval
    if (state.chargingInterval) {
      clearInterval(state.chargingInterval);
      state.chargingInterval = null;
    }

    // Display final summary
    console.log('\n╔═══════════════════════════════════════════╗');
    console.log(`║   ✓ COMPLETE - CONNECTOR ${event.connectorId}`.padEnd(44) + '║');
    console.log('║                                           ║');
    console.log(`║   Final State of Charge: ${state.currentSoC.toFixed(1)}%`.padEnd(44) + '║');
    console.log(`║   Total Energy Delivered: ${(event.meterStop / 1000).toFixed(2)} kWh`.padEnd(44) + '║');
    console.log('║                                           ║');
    console.log('║   Thank you for using DC Fast Charging!  ║');
    console.log('╚═══════════════════════════════════════════╝\n');
  });

  try {
    // Display charger specifications
    console.log('\n╔═══════════════════════════════════════════════════════╗');
    console.log('║        DC FAST CHARGER - TECHNICAL SPECIFICATIONS     ║');
    console.log('╠═══════════════════════════════════════════════════════╣');
    console.log('║  Model: DC-FastCharger-120kW'.padEnd(56) + '║');
    console.log('║  Vendor: SmartCharge'.padEnd(56) + '║');
    console.log('║                                                       ║');
    console.log(`║  Rated Power:        ${CHARGER_SPECS.maxPower / 1000} kW`.padEnd(56) + '║');
    console.log(`║  Output Voltage:     ${CHARGER_SPECS.minVoltage}-${CHARGER_SPECS.maxVoltage}V DC`.padEnd(56) + '║');
    console.log(`║  Max Output Current: ${CHARGER_SPECS.maxCurrent}A DC`.padEnd(56) + '║');
    console.log(`║  Supply Input:       ${CHARGER_SPECS.supplyVoltage}V AC, ${CHARGER_SPECS.supplyPhases}-phase`.padEnd(56) + '║');
    console.log(`║  Power Factor:       ${CHARGER_SPECS.powerFactor}`.padEnd(56) + '║');
    console.log('║  Protocol:           OCPP 1.6J'.padEnd(56) + '║');
    console.log('╚═══════════════════════════════════════════════════════╝\n');
    
    // Step 1: Connect and boot
    logger.info('Step 1: Connecting to OCPP server...');
    await chargePoint.connect();
    
    logger.info('Step 2: Sending boot notification...');
    const bootResponse = await chargePoint.boot();
    
    if (bootResponse.status !== 'Accepted') {
      throw new Error('Boot not accepted');
    }
    logger.info('✓ DC Fast Charger registered and ready');
    logger.info(`✓ Charger specifications: ${CHARGER_SPECS.maxPower / 1000}kW, ${CHARGER_SPECS.minVoltage}-${CHARGER_SPECS.maxVoltage}V DC, ${CHARGER_SPECS.maxCurrent}A max`);

    // Step 2: Simulate vehicles being plugged in on BOTH connectors
    logger.info('\nStep 3: Simulating vehicle connections (plug in both connectors)...');
    logger.info(`   Battery capacity: ${batteryCapacity / 1000} kWh per vehicle`);

    // Send Preparing status for both connectors
    for (let connectorId = 1; connectorId <= 2; connectorId++) {
      const state = getConnectorState(connectorId);
      logger.info(`   Connector ${connectorId} - Initial SOC: ${state.currentSoC}%`);
      await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Preparing);
    }
    logger.info('✓ Both vehicles connected - Status: Preparing');
    logger.info('Waiting for server to send RemoteStartTransaction for each connector...\n');

    // Step 3: Wait for remote start transaction from server on any connector
    logger.info('Charge point is now waiting for remote commands from server...');
    logger.info('   - Server should send RemoteStartTransaction to start charging on each connector');
    logger.info('   - Server should send RemoteStopTransaction to stop charging on each connector\n');

    // Helper to check if any connector has started
    const anyConnectorStarted = () => {
      for (const [, state] of connectorStates) {
        if (state.remoteTransactionStarted) return true;
      }
      return false;
    };

    // Helper to check if all started connectors have stopped
    const allStartedConnectorsStopped = () => {
      for (const [, state] of connectorStates) {
        if (state.remoteTransactionStarted && !state.remoteTransactionStopped) return false;
      }
      return anyConnectorStarted(); // At least one must have started
    };

    // Wait for at least one remote start (with timeout)
    const remoteStartTimeout = 300000; // 5 minutes timeout
    const startTime = Date.now();

    while (!anyConnectorStarted() && (Date.now() - startTime < remoteStartTimeout)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!anyConnectorStarted()) {
      logger.warn('Timeout: No RemoteStartTransaction received from server');
      logger.info('   Cleaning up and disconnecting...');
      for (let connectorId = 1; connectorId <= 2; connectorId++) {
        await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Available);
      }
      chargePoint.disconnect();
      return;
    }

    logger.info('✓ At least one remote transaction started by server');
    logger.info('Charging in progress... Waiting for RemoteStopTransaction...\n');

    // Step 4: Wait for all started transactions to stop
    const remoteStopTimeout = 1200000; // 20 minutes timeout
    const stopStartTime = Date.now();

    while (!allStartedConnectorsStopped() && (Date.now() - stopStartTime < remoteStopTimeout)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Stop any remaining transactions that timed out
    for (let connectorId = 1; connectorId <= 2; connectorId++) {
      const state = getConnectorState(connectorId);
      if (state.remoteTransactionStarted && !state.remoteTransactionStopped) {
        logger.warn(`Timeout: No RemoteStopTransaction received for connector ${connectorId}`);
        logger.info(`   Stopping transaction on connector ${connectorId} locally...`);
        await chargePoint.stopTransaction(connectorId, 'Other');
      }
    }

    logger.info('✓ All transactions completed');

    // Step 5: Return to available and wait a bit
    await new Promise(resolve => setTimeout(resolve, 3000));

    logger.info('\n✓ Session completed successfully');
    logger.info('   Disconnecting from OCPP server...');

    // Cleanup and disconnect
    chargePoint.disconnect();

  } catch (error) {
    logger.error({ error }, 'Session failed');

    // Cleanup all charging intervals
    for (const [, state] of connectorStates) {
      if (state.chargingInterval) {
        clearInterval(state.chargingInterval);
      }
    }

    chargePoint.disconnect();
    process.exit(1);
  }
}

main().catch(console.error);

