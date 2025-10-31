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

