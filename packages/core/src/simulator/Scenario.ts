/**
 * Scenario Definition
 * Defines a charging scenario with steps
 */

export enum ScenarioStepType {
  Connect = 'connect',
  Boot = 'boot',
  Authorize = 'authorize',
  StartTransaction = 'startTransaction',
  Charging = 'charging',
  StopTransaction = 'stopTransaction',
  Disconnect = 'disconnect',
  Wait = 'wait',
}

export interface ScenarioStep {
  type: ScenarioStepType;
  params?: Record<string, unknown>;
  duration?: number;
}

export interface ScenarioConfig {
  name: string;
  description: string;
  steps: ScenarioStep[];
}

export class Scenario {
  constructor(private config: ScenarioConfig) {}

  get name(): string {
    return this.config.name;
  }

  get description(): string {
    return this.config.description;
  }

  get steps(): ScenarioStep[] {
    return this.config.steps;
  }

  /**
   * Create a basic charging scenario
   */
  static basicCharging(duration = 3600): Scenario {
    return new Scenario({
      name: 'Basic Charging',
      description: 'Simple charging session with one connector',
      steps: [
        { type: ScenarioStepType.Connect },
        { type: ScenarioStepType.Boot },
        { 
          type: ScenarioStepType.Authorize,
          params: { idTag: 'RFID-12345' }
        },
        {
          type: ScenarioStepType.StartTransaction,
          params: { connectorId: 1, idTag: 'RFID-12345' }
        },
        {
          type: ScenarioStepType.Charging,
          duration,
          params: { power: 7400 } // 7.4 kW
        },
        {
          type: ScenarioStepType.StopTransaction,
          params: { connectorId: 1 }
        },
        { type: ScenarioStepType.Disconnect },
      ],
    });
  }

  /**
   * Create a quick test scenario
   */
  static quickTest(): Scenario {
    return new Scenario({
      name: 'Quick Test',
      description: 'Quick connection and boot test',
      steps: [
        { type: ScenarioStepType.Connect },
        { type: ScenarioStepType.Boot },
        { type: ScenarioStepType.Wait, duration: 5 },
        { type: ScenarioStepType.Disconnect },
      ],
    });
  }
}

