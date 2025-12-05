/**
 * Idle After Charge Session Example - 120kW DC Fast Charger (Connector 2)
 * 
 * This example demonstrates proper OCPP 1.6J idle time tracking when a vehicle
 * remains connected after charging completes.
 * 
 * OCPP Charging Flow:
 * 1. Connect and boot the charge point
 * 2. Simulate a vehicle being connected to Connector 2 - StatusNotification: Preparing
 * 3. Wait for server to send RemoteStartTransaction command
 * 4. Charging starts - StatusNotification: Charging
 * 5. Simulate charging with meter values (sent periodically) starting from 60% SOC
 * 6. Track and report State of Charge (SOC) up to 100%
 * 7. Charging completes (100% SOC or RemoteStopTransaction)
 * 8. StopTransaction is sent to server
 * 
 * OCPP Idle Time Tracking (Best Practice):
 * 9. Transition to SuspendedEV status - vehicle connected, not charging (idle state)
 *    - StatusNotification with SuspendedEV indicates vehicle is plugged in but not actively charging
 *    - Idle time tracking begins from StopTransaction timestamp
 * 10. Send periodic StatusNotification messages to confirm SuspendedEV state
 *    - Backend uses these to track idle duration
 *    - Operators can implement idle fees based on this period
 *    - MeterValues should show zero or negligible energy during this period
 * 11. When user removes connector - StatusNotification: Available
 *    - This officially ends idle time tracking
 *    - Connector returns to Available for next user
 * 
 * Technical Specifications:
 * - Rated Power: 120kW DC
 * - Output Voltage: 150-1000V DC (adjustable, typical 400V)
 * - Max Output Current: 200A DC
 * - Supply Input: 3-phase AC, 400Vac
 * - Charging Protocol: OCPP 1.6J
 * - SOC Management: Dynamic via OCPP/BMS
 * 
 * Real-World Scenario:
 * - Driver plugs in vehicle at 60% SOC
 * - Central system authorizes and starts charging remotely
 * - Charging progresses with power tapering as SOC increases
 * - Charging completes at 100% SOC
 * - Vehicle remains connected (driver hasn't returned yet)
 * - Backend tracks idle time in SuspendedEV state
 * - Idle fees may apply during this period
 * - Driver eventually returns and unplugs connector
 * - System returns to Available status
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
      numberOfConnectors: 2,  // This station has 2 connectors
      chargePointSerialNumber: 'DC120-2024-002',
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

  // Track remote operations and charging state
  let remoteTransactionStarted = false;
  let remoteTransactionStopped = false;
  let chargingInterval: NodeJS.Timeout | null = null;
  const connectorId = 2;  // Using connector 2
  let chargingComplete = false;
  let connectorRemoved = false;
  
  // Battery and SOC tracking
  let currentSoC = 95;           // Starting State of Charge at 60%
  const batteryCapacity = 60000; // 60 kWh battery (typical for EV)
  let currentVoltage = CHARGER_SPECS.typicalVoltage;  // Start at typical voltage
  let currentCurrent = 0;        // Current amperage

  // Setup event listeners
  chargePoint.on('connectorStatusChanged', (event: any) => {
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
      console.log('║   🚗 VEHICLE CONNECTED (Connector 2)      ║');
      console.log('║   DC Fast Charger - 120kW                 ║');
      console.log(`║   Battery SOC: ${currentSoC}%`.padEnd(44) + '║');
      console.log('║   Waiting for authorization...            ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'Charging') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log('║   ⚡ DC FAST CHARGING IN PROGRESS         ║');
      console.log('║   120kW DC Fast Charger (Connector 2)     ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'SuspendedEV') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log('║   ✓ CHARGING COMPLETE - IDLE STATE        ║');
      console.log(`║   Final SOC: ${currentSoC.toFixed(1)}%`.padEnd(44) + '║');
      console.log('║   Vehicle still connected (not charging)  ║');
      console.log('║   Idle time tracking started              ║');
      console.log('║   Please remove connector to complete     ║');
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
    logger.info(
      { 
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        idTag: event.idTag,
        initialSoC: currentSoC
      },
      `⚡ Transaction ${event.transactionId} started remotely on Connector ${event.connectorId} (SOC: ${currentSoC}%)`
    );
    remoteTransactionStarted = true;

    // Start simulating DC fast charging with meter values
    const connector = chargePoint.getConnector(event.connectorId);
    const intervalSeconds = 10; // Send meter values every 10 seconds

    chargingInterval = setInterval(async () => {
      if (connector.hasTransaction && !chargingComplete) {
        // Calculate power based on current SOC (includes tapering)
        const powerWatts = calculateChargingPower(currentSoC);
        
        // Calculate voltage and current based on power
        // P = V * I, so I = P / V
        currentVoltage = CHARGER_SPECS.typicalVoltage; // In real scenario, this would vary
        currentCurrent = Math.min(powerWatts / currentVoltage, CHARGER_SPECS.maxCurrent);
        
        // Calculate energy consumed in this interval (Wh)
        const energyWh = (powerWatts * intervalSeconds) / 3600;
        const currentMeterValue = connector.getCurrentMeterValue() + energyWh;
        
        connector.updateMeterValue(currentMeterValue);
        
        // Update SOC based on energy delivered
        // SOC increase = (energy delivered / battery capacity) * 100
        const socIncrease = (energyWh / batteryCapacity) * 100;
        currentSoC = Math.min(currentSoC + socIncrease, 100);
        
        // Check if charging is complete (100% SOC reached)
        if (currentSoC >= 100 && !chargingComplete) {
          chargingComplete = true;
          logger.info('🔋 Battery fully charged! Stopping transaction...');
          
          // Stop the transaction when battery is full
          await chargePoint.stopTransaction(event.connectorId, 'Local');
          
          // Clear the charging interval
          if (chargingInterval) {
            clearInterval(chargingInterval);
            chargingInterval = null;
          }
          
          // Transition to SuspendedEV status - vehicle still connected but not charging (idle state)
          // This is the proper OCPP status for idle time tracking
          await chargePoint.sendStatusNotification(event.connectorId, ChargePointStatus.SuspendedEV);
          
          logger.info('💡 Vehicle still connected in idle state (SuspendedEV). Idle time tracking started...');
          return;
        }
        
        // Send comprehensive meter values to server including SOC
        const transaction = connector.transaction;
        if (transaction) {
          await sendComprehensiveMeterValues(
            event.connectorId,
            transaction.id,
            currentMeterValue,
            currentSoC,
            powerWatts,
            currentVoltage,
            currentCurrent
          );
          
          // Display simulation: Update display with charging info
          const energyDelivered = connector.getEnergyConsumed();
          const chargingTime = Math.floor((Date.now() - transaction.startTime.getTime()) / 1000);
          const minutes = Math.floor(chargingTime / 60);
          const seconds = chargingTime % 60;
          
          console.log('╔═══════════════════════════════════════════╗');
          console.log('║   ⚡ DC FAST CHARGING IN PROGRESS         ║');
          console.log('║   Connector 2                             ║');
          console.log('║                                           ║');
          console.log(`║   State of Charge: ${currentSoC.toFixed(1)}%`.padEnd(44) + '║');
          console.log(`║   Power: ${(powerWatts / 1000).toFixed(1)} kW`.padEnd(44) + '║');
          console.log(`║   Voltage: ${currentVoltage.toFixed(0)} V DC`.padEnd(44) + '║');
          console.log(`║   Current: ${currentCurrent.toFixed(1)} A`.padEnd(44) + '║');
          console.log('║                                           ║');
          console.log(`║   Energy Delivered: ${(energyDelivered / 1000).toFixed(2)} kWh`.padEnd(44) + '║');
          console.log(`║   Charging Time: ${minutes}m ${seconds}s`.padEnd(44) + '║');
          console.log('║                                           ║');
          if (currentSoC >= 80) {
            console.log('║   ⚠️  Power tapering (SOC > 80%)          ║');
          }
          console.log('╚═══════════════════════════════════════════╝\n');
          
          logger.info(
            {
              soc: currentSoC.toFixed(1),
              power: (powerWatts / 1000).toFixed(1),
              voltage: currentVoltage.toFixed(0),
              current: currentCurrent.toFixed(1),
              energyDelivered: (energyDelivered / 1000).toFixed(2)
            },
            `Meter values sent - SOC: ${currentSoC.toFixed(1)}%, Power: ${(powerWatts / 1000).toFixed(1)}kW`
          );
        }
      } else if (chargingComplete) {
        // Transaction stopped, clear interval
        if (chargingInterval) {
          clearInterval(chargingInterval);
          chargingInterval = null;
        }
      }
    }, intervalSeconds * 1000);
  });

  chargePoint.on('transactionStopped', (event: any) => {
    logger.info(
      { 
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        meterStop: event.meterStop,
        finalSoC: currentSoC,
        reason: 'Charging complete - entering idle state'
      },
      `⏹ Transaction ${event.transactionId} stopped (Final SOC: ${currentSoC.toFixed(1)}%)`
    );
    remoteTransactionStopped = true;

    // Clear charging interval if still running
    if (chargingInterval) {
      clearInterval(chargingInterval);
      chargingInterval = null;
    }

    // Display final summary
    console.log('\n╔═══════════════════════════════════════════╗');
    console.log('║   ✓ CHARGING SESSION COMPLETE             ║');
    console.log('║   Connector 2                             ║');
    console.log('║                                           ║');
    console.log(`║   Final State of Charge: ${currentSoC.toFixed(1)}%`.padEnd(44) + '║');
    console.log(`║   Total Energy Delivered: ${(event.meterStop / 1000).toFixed(2)} kWh`.padEnd(44) + '║');
    console.log('║                                           ║');
    console.log('║   Status: SuspendedEV (Idle)              ║');
    console.log('║   Vehicle connected - No active charging  ║');
    console.log('║   Idle time tracking in progress...       ║');
    console.log('╚═══════════════════════════════════════════╝\n');
  });

  // Simulate connector removal after a delay (user unplugging the cable)
  // This transitions the connector from SuspendedEV to Available, ending idle time tracking
  const simulateConnectorRemoval = (delaySeconds: number = 30, idleStartTime?: number): NodeJS.Timeout => {
    return setTimeout(async () => {
      logger.info('👤 User is removing the connector from vehicle...');
      connectorRemoved = true;
      
      // Calculate total idle time
      const totalIdleSeconds = idleStartTime ? Math.floor((Date.now() - idleStartTime) / 1000) : 0;
      const idleMinutes = Math.floor(totalIdleSeconds / 60);
      const idleSeconds = totalIdleSeconds % 60;
      
      // Display connector removal
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log('║   🔌 CONNECTOR REMOVED                    ║');
      console.log('║   Connector 2                             ║');
      console.log('║                                           ║');
      if (idleStartTime) {
        console.log(`║   Total Idle Time: ${idleMinutes}m ${idleSeconds}s`.padEnd(44) + '║');
        console.log('║                                           ║');
      }
      console.log('║   Session ended                           ║');
      console.log('║   Thank you for using DC Fast Charging!  ║');
      console.log('╚═══════════════════════════════════════════╝\n');
      
      // Return connector to Available status - this officially ends idle time tracking
      await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Available);
      logger.info(
        { 
          totalIdleMinutes: idleMinutes,
          totalIdleSeconds: idleSeconds,
          status: 'Available'
        },
        '✓ Connector removed - StatusNotification: Available. Idle time tracking ended.'
      );
    }, delaySeconds * 1000);
  };

  try {
    // Display charger specifications
    console.log('\n╔═══════════════════════════════════════════════════════╗');
    console.log('║        DC FAST CHARGER - TECHNICAL SPECIFICATIONS     ║');
    console.log('║                     Connector 2                       ║');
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

    // Step 2: Simulate vehicle being plugged into Connector 2
    logger.info('\nStep 3: Simulating vehicle connection to Connector 2 (plug in)...');
    logger.info(`   Initial battery SOC: ${currentSoC}%`);
    logger.info(`   Battery capacity: ${batteryCapacity / 1000} kWh`);
    await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Preparing);
    logger.info('✓ Vehicle connected to Connector 2 - Status: Preparing');
    logger.info('💡 Waiting for server to send RemoteStartTransaction...\n');

    // Step 3: Wait for remote start transaction from server
    logger.info('⏳ Charge point is now waiting for remote commands from server...');
    logger.info('   - Server should send RemoteStartTransaction to start charging');
    logger.info('   - Server can send RemoteStopTransaction to stop charging early');
    logger.info('   - Or charging will stop automatically at 100% SOC\n');

    // Wait for remote start (with timeout for demo purposes)
    const remoteStartTimeout = 300000; // 5 minutes timeout
    const startTime = Date.now();
    
    while (!remoteTransactionStarted && (Date.now() - startTime < remoteStartTimeout)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!remoteTransactionStarted) {
      logger.warn('⚠️  Timeout: No RemoteStartTransaction received from server');
      logger.info('   Cleaning up and disconnecting...');
      await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Available);
      chargePoint.disconnect();
      return;
    }

    logger.info('✓ Remote transaction started by server');
    logger.info('⏳ Charging in progress... Will stop at 100% SOC or RemoteStopTransaction...\n');

    // Step 4: Wait for charging to complete or remote stop
    // The charging loop is handled by the interval in the transactionStarted event
    const chargingTimeout = 1800000; // 30 minutes timeout
    const chargingStartTime = Date.now();
    
    while (!chargingComplete && !remoteTransactionStopped && (Date.now() - chargingStartTime < chargingTimeout)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!chargingComplete && !remoteTransactionStopped) {
      logger.warn('⚠️  Timeout: Charging did not complete in expected time');
      logger.info('   Stopping transaction locally...');
      await chargePoint.stopTransaction(connectorId, 'Other');
    }

    if (chargingComplete) {
      logger.info('✓ Charging completed - Battery at 100% SOC');
    } else {
      logger.info('✓ Transaction stopped by server before reaching 100%');
    }

    // Step 5: Idle period - vehicle remains connected (OCPP idle time tracking)
    logger.info('\n💤 IDLE TIME TRACKING: Vehicle remains connected after charging');
    logger.info('   Status: SuspendedEV (vehicle connected, not charging)');
    logger.info('   Simulating real-world scenario where driver has not returned yet');
    logger.info('   Backend tracking idle time from StopTransaction event...\n');

    // Track idle start time (from when transaction stopped)
    const idleStartTime = Date.now();
    
    // Simulate periodic idle status updates (every 30 seconds)
    // Send StatusNotification to confirm connector remains in SuspendedEV state
    const idleUpdateInterval = setInterval(async () => {
      const idleMinutes = Math.floor((Date.now() - idleStartTime) / 60000);
      const idleSeconds = Math.floor((Date.now() - idleStartTime) / 1000);
      
      // Send StatusNotification to backend (best practice for idle tracking)
      await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.SuspendedEV);
      
      console.log('╔═══════════════════════════════════════════╗');
      console.log('║   💤 IDLE STATE - Vehicle Connected       ║');
      console.log('║   Connector 2 - Status: SuspendedEV       ║');
      console.log('║                                           ║');
      console.log(`║   Battery: ${currentSoC.toFixed(1)}% (Fully Charged)`.padEnd(44) + '║');
      console.log(`║   Idle Time: ${idleMinutes}m ${idleSeconds % 60}s`.padEnd(44) + '║');
      console.log('║   Power: 0 kW (No active charging)        ║');
      console.log('║                                           ║');
      console.log('║   💰 Idle fees may apply                  ║');
      console.log('║   Waiting for connector removal...        ║');
      console.log('╚═══════════════════════════════════════════╝\n');
      
      logger.info(
        { 
          idleMinutes, 
          idleSeconds,
          status: 'SuspendedEV',
          soc: currentSoC.toFixed(1)
        }, 
        `Idle tracking: ${idleMinutes}m ${idleSeconds % 60}s - StatusNotification sent`
      );
    }, 30000);

    // Schedule connector removal after idle period (600 seconds = 10 minutes for demo)
    logger.info('   Connector will be removed in 600 seconds (10 minutes) - simulating user return...\n');
    const removalTimeout = simulateConnectorRemoval(600, idleStartTime);

    // Wait for connector removal
    while (!connectorRemoved) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Cleanup intervals
    clearInterval(idleUpdateInterval);
    clearTimeout(removalTimeout);

    // Step 6: Complete and disconnect
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    logger.info('\n✓ Session completed successfully with idle period simulation');
    logger.info('   Disconnecting from OCPP server...');
    
    // Cleanup and disconnect
    chargePoint.disconnect();

  } catch (error) {
    logger.error({ error }, 'Session failed');
    
    // Cleanup
    if (chargingInterval) {
      clearInterval(chargingInterval);
    }
    
    chargePoint.disconnect();
    process.exit(1);
  }
}

main().catch(console.error);

