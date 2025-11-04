/**
 * Scenario Command
 * Run a predefined scenario
 */

import chalk from 'chalk';
import ora from 'ora';

import {
  createLogger,
  Scenario,
  ScenarioRunner,
  type ChargePointConfig,
} from '@ocpp-simulator/core';

interface ScenarioOptions {
  url: string;
  id: string;
  scenario: string;
  vendor: string;
  model: string;
  connectors: string;
  debug: boolean;
  pretty: boolean;
}

/**
 * Get color for status display
 */
function getStatusColor(status: string): 'green' | 'yellow' | 'red' | 'blue' | 'cyan' | 'magenta' | 'gray' {
  switch (status) {
    case 'Available':
      return 'green';
    case 'Preparing':
      return 'yellow';
    case 'Charging':
      return 'cyan';
    case 'SuspendedEVSE':
    case 'SuspendedEV':
      return 'magenta';
    case 'Finishing':
      return 'blue';
    case 'Reserved':
      return 'yellow';
    case 'Unavailable':
      return 'gray';
    case 'Faulted':
      return 'red';
    default:
      return 'gray';
  }
}

/**
 * Setup event listeners for charge point
 */
function setupChargePointListeners(chargePoint: any): void {
  // Connector status change events
  chargePoint.on('connectorStatusChanged', (event: any) => {
    const connectorLabel = event.connectorId === 0 
      ? chalk.bold('Connector 0 (Charge Point)') 
      : chalk.bold(`Connector ${event.connectorId}`);
    
    const statusColor = getStatusColor(event.newStatus);
    const statusLabel = chalk[statusColor](event.newStatus);
    
    console.log(
      chalk.blue('🔌'),
      connectorLabel,
      chalk.gray('→'),
      statusLabel
    );
  });

  // Transaction events
  chargePoint.on('transactionStarted', (event: any) => {
    console.log(
      chalk.green('⚡'),
      chalk.bold(`Connector ${event.connectorId}`),
      chalk.gray('→'),
      chalk.green('Transaction Started'),
      chalk.gray(`(ID: ${event.transactionId}, Tag: ${event.idTag})`)
    );
  });

  chargePoint.on('transactionStopped', (event: any) => {
    console.log(
      chalk.yellow('⏹'),
      chalk.bold(`Connector ${event.connectorId}`),
      chalk.gray('→'),
      chalk.yellow('Transaction Stopped'),
      chalk.gray(`(ID: ${event.transactionId}, Meter: ${event.meterStop} Wh)`)
    );
  });

  chargePoint.on('meterValueUpdated', (event: any) => {
    console.log(
      chalk.cyan('📊'),
      chalk.bold(`Connector ${event.connectorId}`),
      chalk.gray('→'),
      chalk.cyan('Meter Value:'),
      chalk.white(`${event.meterValue} Wh`),
      chalk.gray(`(Transaction: ${event.transactionId})`)
    );
  });
}

export async function runScenario(options: ScenarioOptions): Promise<void> {
  const spinner = ora('Initializing scenario...').start();

  // Create logger
  const logger = createLogger({
    level: options.debug ? 'debug' : 'info',
    pretty: options.pretty,
  });

  // Build configuration
  const config: ChargePointConfig = {
    chargePointId: options.id,
    chargePointVendor: options.vendor,
    chargePointModel: options.model,
    numberOfConnectors: parseInt(options.connectors, 10),
    firmwareVersion: '1.0.0',
  };

  const connectionOptions = {
    url: options.url,
    chargePointId: options.id,
  };

  try {
    // Create scenario
    let scenario: Scenario;
    switch (options.scenario.toLowerCase()) {
      case 'basic':
        scenario = Scenario.basicCharging(60); // 1 minute for demo
        break;
      case 'quick':
        scenario = Scenario.quickTest();
        break;
      default:
        throw new Error(`Unknown scenario: ${options.scenario}`);
    }

    spinner.succeed(chalk.green(`Scenario loaded: ${scenario.name}`));
    console.log(chalk.gray(scenario.description));
    console.log(chalk.blue(`\nSteps: ${scenario.steps.length}\n`));

    // Create runner
    const runner = new ScenarioRunner(config, connectionOptions, logger);

    // Initialize charge point and setup event listeners
    const chargePoint = runner.initialize();
    setupChargePointListeners(chargePoint);

    // Run scenario
    spinner.start('Running scenario...');
    await runner.run(scenario);

    spinner.succeed(chalk.green('Scenario completed successfully'));
    process.exit(0);
  } catch (error) {
    spinner.fail(chalk.red('Scenario failed'));
    throw error;
  }
}

