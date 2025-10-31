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

