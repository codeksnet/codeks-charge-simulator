/**
 * Remote Start/Stop Session Example - 120kW DC Fast Charger
 * 
 * This example simulates a physical 120kW DC fast charging station with:
 * 1. Connect and boot the charge point
 * 2. Simulate a vehicle being connected (plugged in) - sends Preparing status
 * 3. Wait for server to send RemoteStartTransaction command
 * 4. Simulate charging with meter values (sent periodically)
 * 5. Track and report State of Charge (SOC) starting from 20%
 * 6. Wait for server to send RemoteStopTransaction command
 * 7. Complete the session and disconnect
 * 
 * Technical Specifications:
 * - Rated Power: 120kW DC
 * - Output Voltage: 150-1000V DC (adjustable, typical 400V)
 * - Max Output Current: 200A DC
 * - Supply Input: 3-phase AC, 400Vac
 * - Charging Protocol: OCPP 1.6J
 * - SOC Management: Dynamic via OCPP/BMS
 * 
 * This mimics a real-world scenario where:
 * - A driver plugs in their vehicle (20% SOC)
 * - The central system authorizes and starts the charging remotely
 * - The charging station displays charging progress with SOC
 * - Charging power tapers as SOC approaches 80-90%
 * - The central system stops the charging when complete or requested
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
      numberOfConnectors: 1,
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

  // Track remote operations and charging state
  let remoteTransactionStarted = false;
  let remoteTransactionStopped = false;
  let chargingInterval: NodeJS.Timeout | null = null;
  const connectorId = 1;
  
  // Battery and SOC tracking
  let currentSoC = 20;           // Starting State of Charge at 20%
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
      console.log('║   🚗 VEHICLE CONNECTED                    ║');
      console.log('║   DC Fast Charger - 120kW                 ║');
      console.log(`║   Battery SOC: ${currentSoC}%`.padEnd(44) + '║');
      console.log('║   Waiting for authorization...            ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'Charging') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log('║   ⚡ DC FAST CHARGING IN PROGRESS         ║');
      console.log('║   120kW DC Fast Charger                   ║');
      console.log('╚═══════════════════════════════════════════╝\n');
    } else if (event.newStatus === 'Finishing') {
      console.log('\n╔═══════════════════════════════════════════╗');
      console.log('║   ✓ CHARGING COMPLETE                     ║');
      console.log(`║   Final SOC: ${currentSoC}%`.padEnd(44) + '║');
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
    logger.info(
      { 
        connectorId: event.connectorId,
        transactionId: event.transactionId,
        idTag: event.idTag,
        initialSoC: currentSoC
      },
      `⚡ Transaction ${event.transactionId} started remotely (SOC: ${currentSoC}%)`
    );
    remoteTransactionStarted = true;

    // Start simulating DC fast charging with meter values
    const connector = chargePoint.getConnector(event.connectorId);
    const intervalSeconds = 10; // Send meter values every 10 seconds

    chargingInterval = setInterval(async () => {
      if (connector.hasTransaction) {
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
      } else {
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
        finalSoC: currentSoC
      },
      `⏹ Transaction ${event.transactionId} stopped remotely (Final SOC: ${currentSoC.toFixed(1)}%)`
    );
    remoteTransactionStopped = true;

    // Clear charging interval
    if (chargingInterval) {
      clearInterval(chargingInterval);
      chargingInterval = null;
    }

    // Display final summary
    console.log('\n╔═══════════════════════════════════════════╗');
    console.log('║   ✓ CHARGING SESSION COMPLETE             ║');
    console.log('║                                           ║');
    console.log(`║   Final State of Charge: ${currentSoC.toFixed(1)}%`.padEnd(44) + '║');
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

    // Step 2: Simulate vehicle being plugged in
    logger.info('\nStep 3: Simulating vehicle connection (plug in)...');
    logger.info(`   Initial battery SOC: ${currentSoC}%`);
    logger.info(`   Battery capacity: ${batteryCapacity / 1000} kWh`);
    await chargePoint.sendStatusNotification(connectorId, ChargePointStatus.Preparing);
    logger.info('✓ Vehicle connected - Status: Preparing');
    logger.info('💡 Waiting for server to send RemoteStartTransaction...\n');

    // Step 3: Wait for remote start transaction from server
    // In a real scenario, the server would send this based on user authorization
    // For this example, we wait indefinitely until the server sends the command
    logger.info('⏳ Charge point is now waiting for remote commands from server...');
    logger.info('   - Server should send RemoteStartTransaction to start charging');
    logger.info('   - Server should send RemoteStopTransaction to stop charging\n');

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
    logger.info('⏳ Charging in progress... Waiting for RemoteStopTransaction...\n');

    // Step 4: Wait for remote stop transaction from server
    // The charging loop is handled by the interval in the transactionStarted event
    const remoteStopTimeout = 1200000; // 20 minutes timeout
    const stopStartTime = Date.now();
    
    while (!remoteTransactionStopped && (Date.now() - stopStartTime < remoteStopTimeout)) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!remoteTransactionStopped) {
      logger.warn('⚠️  Timeout: No RemoteStopTransaction received from server');
      logger.info('   Stopping transaction locally...');
      await chargePoint.stopTransaction(connectorId, 'Other');
    }

    logger.info('✓ Remote transaction stopped by server');

    // Step 5: Return to available and wait a bit
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    logger.info('\n✓ Session completed successfully');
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

