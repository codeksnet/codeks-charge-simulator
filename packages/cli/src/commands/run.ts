/**
 * Run Command
 * Start a charge point simulator and keep it running
 */

import chalk from 'chalk';
import ora from 'ora';

import { ChargePoint, createLogger, type ChargePointConfig } from '@ocpp-simulator/core';

interface RunOptions {
  url: string;
  id: string;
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

export async function runSimulator(options: RunOptions): Promise<void> {
  const spinner = ora('Initializing charge point...').start();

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
    // Create charge point
    const chargePoint = new ChargePoint(config, connectionOptions, logger);

    // Setup event handlers
    chargePoint.on('connected', () => {
      spinner.succeed(chalk.green('Connected to OCPP server'));
    });

    chargePoint.on('disconnected', () => {
      spinner.warn(chalk.yellow('Disconnected from OCPP server'));
    });

    chargePoint.on('error', (error: Error) => {
      spinner.fail(chalk.red(`Error: ${error.message}`));
    });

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

    // Connect
    spinner.text = 'Connecting to OCPP server...';
    await chargePoint.connect();

    // Boot
    spinner.text = 'Sending BootNotification...';
    const bootResponse = await chargePoint.boot();

    if (bootResponse.status === 'Accepted') {
      spinner.succeed(chalk.green('Charge point registered successfully'));
      console.log(chalk.blue('Heartbeat interval:'), bootResponse.interval, 'seconds');
      console.log(chalk.blue('Current time:'), bootResponse.currentTime);
    } else {
      spinner.fail(chalk.red(`Registration ${bootResponse.status.toLowerCase()}`));
      process.exit(1);
    }

    console.log(chalk.green('\n✓ Charge point is now running'));
    console.log(chalk.gray('Press Ctrl+C to stop\n'));

    // Keep the process running
    process.on('SIGINT', () => {
      console.log(chalk.yellow('\n\nShutting down...'));
      chargePoint.disconnect();
      process.exit(0);
    });

    process.on('SIGTERM', () => {
      chargePoint.disconnect();
      process.exit(0);
    });
  } catch (error) {
    spinner.fail(chalk.red('Failed to start charge point'));
    throw error;
  }
}

