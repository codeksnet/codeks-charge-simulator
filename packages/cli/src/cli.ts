#!/usr/bin/env node

/**
 * OCPP Simulator CLI
 * Command-line interface for the OCPP 1.6 Charge Point Simulator
 */

import { Command } from 'commander';
import chalk from 'chalk';

import { runSimulator } from './commands/run.js';
import { runScenario } from './commands/scenario.js';
import { interactiveMode } from './commands/interactive.js';

const program = new Command();

program
  .name('ocpp-simulator')
  .description('OCPP 1.6 Charge Point Simulator')
  .version('0.0.1');

// Run command
program
  .command('run')
  .description('Run a charge point simulator')
  .requiredOption('-u, --url <url>', 'OCPP server URL (e.g., ws://localhost:9000)')
  .requiredOption('-i, --id <chargePointId>', 'Charge point ID')
  .option('-v, --vendor <vendor>', 'Charge point vendor', 'MyCompany')
  .option('-m, --model <model>', 'Charge point model', 'FastCharger-X1')
  .option('-c, --connectors <number>', 'Number of connectors', '2')
  .option('-d, --debug', 'Enable debug logging', false)
  .option('--pretty', 'Pretty print logs', false)
  .action(async (options) => {
    try {
      await runSimulator(options);
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Scenario command
program
  .command('scenario')
  .description('Run a predefined scenario')
  .requiredOption('-u, --url <url>', 'OCPP server URL')
  .requiredOption('-i, --id <chargePointId>', 'Charge point ID')
  .option('-s, --scenario <name>', 'Scenario name', 'basic')
  .option('-v, --vendor <vendor>', 'Charge point vendor', 'MyCompany')
  .option('-m, --model <model>', 'Charge point model', 'FastCharger-X1')
  .option('-c, --connectors <number>', 'Number of connectors', '2')
  .option('-d, --debug', 'Enable debug logging', false)
  .option('--pretty', 'Pretty print logs', false)
  .action(async (options) => {
    try {
      await runScenario(options);
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Interactive command
program
  .command('interactive')
  .alias('i')
  .description('Run in interactive mode')
  .action(async () => {
    try {
      await interactiveMode();
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

program.parse();

