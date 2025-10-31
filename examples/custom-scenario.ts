/**
 * Custom Scenario Example
 * 
 * This example shows how to create and run a custom scenario.
 */

import {
  createLogger,
  Scenario,
  ScenarioRunner,
  ScenarioStepType,
  type ChargePointConfig,
} from '@ocpp-simulator/core';

async function main() {
  const logger = createLogger({ level: 'info', pretty: true });

  // Define charge point configuration
  const config: ChargePointConfig = {
    chargePointId: 'CP003',
    chargePointVendor: 'MyCompany',
    chargePointModel: 'FastCharger-X1',
    numberOfConnectors: 2,
  };

  const connectionOptions = {
    url: 'ws://localhost:9000',
    chargePointId: 'CP003',
  };

  // Create a custom scenario
  const customScenario = new Scenario({
    name: 'Quick Charge Test',
    description: 'A quick charging test with multiple operations',
    steps: [
      // Connect and boot
      { type: ScenarioStepType.Connect },
      { type: ScenarioStepType.Boot },
      
      // Wait a bit
      { type: ScenarioStepType.Wait, duration: 2 },
      
      // First charging session
      {
        type: ScenarioStepType.Authorize,
        params: { idTag: 'RFID-USER-1' },
      },
      {
        type: ScenarioStepType.StartTransaction,
        params: { connectorId: 1, idTag: 'RFID-USER-1' },
      },
      {
        type: ScenarioStepType.Charging,
        duration: 30, // 30 seconds
        params: { connectorId: 1, power: 7400, interval: 10 },
      },
      {
        type: ScenarioStepType.StopTransaction,
        params: { connectorId: 1 },
      },
      
      // Wait between sessions
      { type: ScenarioStepType.Wait, duration: 5 },
      
      // Second charging session on different connector
      {
        type: ScenarioStepType.Authorize,
        params: { idTag: 'RFID-USER-2' },
      },
      {
        type: ScenarioStepType.StartTransaction,
        params: { connectorId: 2, idTag: 'RFID-USER-2' },
      },
      {
        type: ScenarioStepType.Charging,
        duration: 20,
        params: { connectorId: 2, power: 11000, interval: 10 }, // 11 kW
      },
      {
        type: ScenarioStepType.StopTransaction,
        params: { connectorId: 2 },
      },
      
      // Disconnect
      { type: ScenarioStepType.Disconnect },
    ],
  });

  // Create and run the scenario
  try {
    logger.info('Starting custom scenario...');
    const runner = new ScenarioRunner(config, connectionOptions, logger);
    await runner.run(customScenario);
    logger.info('✓ Custom scenario completed successfully');
  } catch (error) {
    logger.error({ error }, 'Scenario failed');
    process.exit(1);
  }
}

main().catch(console.error);

