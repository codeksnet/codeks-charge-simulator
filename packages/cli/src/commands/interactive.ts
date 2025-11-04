/**
 * Interactive Command
 * Interactive mode with prompts
 */

import inquirer from 'inquirer';
import chalk from 'chalk';

import { runSimulator } from './run.js';
import { runScenario } from './scenario.js';

interface InteractiveAnswers {
  mode: 'run' | 'scenario';
  url: string;
  id: string;
  vendor: string;
  model: string;
  connectors: number;
  scenario?: string;
  debug: boolean;
  pretty: boolean;
}

export async function interactiveMode(): Promise<void> {
  console.log(chalk.blue.bold('\n🔌 OCPP Charge Point Simulator\n'));

  const answers = await inquirer.prompt<InteractiveAnswers>([
    {
      type: 'list',
      name: 'mode',
      message: 'Select mode:',
      choices: [
        { name: 'Run simulator (keep running)', value: 'run' },
        { name: 'Run scenario (automated test)', value: 'scenario' },
      ],
    },
    {
      type: 'input',
      name: 'url',
      message: 'OCPP server URL:',
      default: 'ws://116.203.208.156:80/ocpp/',
      validate: (input: string) => {
        if (!input.startsWith('ws://') && !input.startsWith('wss://')) {
          return 'URL must start with ws:// or wss://';
        }
        return true;
      },
    },
    {
      type: 'input',
      name: 'id',
      message: 'Charge point ID:',
      default: 'CP001',
      validate: (input: string) => (input.length > 0 ? true : 'ID is required'),
    },
    {
      type: 'input',
      name: 'vendor',
      message: 'Vendor name:',
      default: 'MyCompany',
    },
    {
      type: 'input',
      name: 'model',
      message: 'Model name:',
      default: 'FastCharger-X1',
    },
    {
      type: 'number',
      name: 'connectors',
      message: 'Number of connectors:',
      default: 2,
      validate: (input: number) =>
        input > 0 && input <= 10 ? true : 'Must be between 1 and 10',
    },
    {
      type: 'list',
      name: 'scenario',
      message: 'Select scenario:',
      choices: [
        { name: 'Basic charging (1 minute)', value: 'basic' },
        { name: 'Quick test (5 seconds)', value: 'quick' },
      ],
      when: (answers: InteractiveAnswers) => answers.mode === 'scenario',
    },
    {
      type: 'confirm',
      name: 'debug',
      message: 'Enable debug logging?',
      default: false,
    },
    {
      type: 'confirm',
      name: 'pretty',
      message: 'Pretty print logs?',
      default: true,
    },
  ]);

  console.log(); // Empty line

  const options = {
    url: answers.url,
    id: answers.id,
    vendor: answers.vendor,
    model: answers.model,
    connectors: answers.connectors.toString(),
    debug: answers.debug,
    pretty: answers.pretty,
  };

  if (answers.mode === 'scenario') {
    await runScenario({
      ...options,
      scenario: answers.scenario ?? 'basic',
    });
  } else {
    await runSimulator(options);
  }
}

