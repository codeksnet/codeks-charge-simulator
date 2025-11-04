/**
 * Scenario Runner
 * Executes charging scenarios
 */

import type { Logger } from 'pino';

import { ChargePoint } from '../chargepoint/ChargePoint.js';
import { Scenario, ScenarioStepType, type ScenarioStep } from './Scenario.js';
import type { ChargePointConfig, ConnectionOptions } from '../protocol/types.js';

export class ScenarioRunner {
  private chargePoint: ChargePoint | null = null;

  constructor(
    private config: ChargePointConfig,
    private connectionOptions: ConnectionOptions,
    private logger: Logger
  ) {}

  /**
   * Get the charge point instance
   */
  getChargePoint(): ChargePoint | null {
    return this.chargePoint;
  }

  /**
   * Initialize charge point (create instance without connecting)
   * Useful for setting up event listeners before running scenario
   */
  initialize(): ChargePoint {
    if (!this.chargePoint) {
      this.chargePoint = new ChargePoint(
        this.config,
        this.connectionOptions,
        this.logger
      );
    }
    return this.chargePoint;
  }

  /**
   * Run a scenario
   */
  async run(scenario: Scenario): Promise<void> {
    this.logger.info(
      { scenario: scenario.name },
      `Starting scenario: ${scenario.description}`
    );

    for (const step of scenario.steps) {
      await this.executeStep(step);
    }

    this.logger.info({ scenario: scenario.name }, 'Scenario completed');
  }

  /**
   * Execute a single scenario step
   */
  private async executeStep(step: ScenarioStep): Promise<void> {
    this.logger.info({ step: step.type }, `Executing step: ${step.type}`);

    switch (step.type) {
      case ScenarioStepType.Connect:
        await this.stepConnect();
        break;

      case ScenarioStepType.Boot:
        await this.stepBoot();
        break;

      case ScenarioStepType.Authorize:
        await this.stepAuthorize(step.params);
        break;

      case ScenarioStepType.StartTransaction:
        await this.stepStartTransaction(step.params);
        break;

      case ScenarioStepType.Charging:
        await this.stepCharging(step.duration ?? 0, step.params);
        break;

      case ScenarioStepType.StopTransaction:
        await this.stepStopTransaction(step.params);
        break;

      case ScenarioStepType.Disconnect:
        await this.stepDisconnect();
        break;

      case ScenarioStepType.Wait:
        await this.stepWait(step.duration ?? 0);
        break;

      default:
        this.logger.warn({ step: step.type }, 'Unknown step type');
    }
  }

  /**
   * Connect step
   */
  private async stepConnect(): Promise<void> {
    if (!this.chargePoint) {
      this.chargePoint = new ChargePoint(
        this.config,
        this.connectionOptions,
        this.logger
      );
    }
    await this.chargePoint.connect();
  }

  /**
   * Boot step
   */
  private async stepBoot(): Promise<void> {
    if (!this.chargePoint) {
      throw new Error('Charge point not connected');
    }
    await this.chargePoint.boot();
  }

  /**
   * Authorize step
   */
  private async stepAuthorize(params?: Record<string, unknown>): Promise<void> {
    if (!this.chargePoint) {
      throw new Error('Charge point not connected');
    }

    const idTag = (params?.idTag as string) ?? 'DEFAULT-TAG';
    const response = await this.chargePoint.authorize(idTag);
    this.logger.info({ idTag, status: response.idTagInfo.status }, 'Authorization result');
  }

  /**
   * Start transaction step
   */
  private async stepStartTransaction(
    params?: Record<string, unknown>
  ): Promise<void> {
    if (!this.chargePoint) {
      throw new Error('Charge point not connected');
    }

    const connectorId = (params?.connectorId as number) ?? 1;
    const idTag = (params?.idTag as string) ?? 'DEFAULT-TAG';

    const transactionId = await this.chargePoint.startTransaction(
      connectorId,
      idTag
    );
    this.logger.info({ connectorId, transactionId }, 'Transaction started');
  }

  /**
   * Charging step (simulate charging with meter values)
   */
  private async stepCharging(
    duration: number,
    params?: Record<string, unknown>
  ): Promise<void> {
    if (!this.chargePoint) {
      throw new Error('Charge point not connected');
    }

    const connectorId = (params?.connectorId as number) ?? 1;
    const power = (params?.power as number) ?? 7400; // Watts
    const interval = (params?.interval as number) ?? 60; // seconds

    const connector = this.chargePoint.getConnector(connectorId);
    const transaction = connector.transaction;

    if (!transaction) {
      throw new Error(`No active transaction on connector ${connectorId}`);
    }

    const iterations = Math.ceil(duration / interval);

    for (let i = 0; i < iterations; i++) {
      // Calculate energy consumed in this interval (Wh)
      const energyWh = (power * interval) / 3600;
      const newMeterValue = connector.getCurrentMeterValue() + energyWh;
      connector.updateMeterValue(newMeterValue);

      // Send meter values
      await this.chargePoint.sendMeterValues(connectorId, transaction.id);

      // Wait for the interval
      if (i < iterations - 1) {
        await new Promise((resolve) => setTimeout(resolve, interval * 1000));
      }
    }

    this.logger.info(
      { connectorId, duration, energyConsumed: connector.getEnergyConsumed() },
      'Charging completed'
    );
  }

  /**
   * Stop transaction step
   */
  private async stepStopTransaction(
    params?: Record<string, unknown>
  ): Promise<void> {
    if (!this.chargePoint) {
      throw new Error('Charge point not connected');
    }

    const connectorId = (params?.connectorId as number) ?? 1;
    await this.chargePoint.stopTransaction(connectorId);
    this.logger.info({ connectorId }, 'Transaction stopped');
  }

  /**
   * Disconnect step
   */
  private async stepDisconnect(): Promise<void> {
    if (this.chargePoint) {
      this.chargePoint.disconnect();
      this.chargePoint = null;
    }
  }

  /**
   * Wait step
   */
  private async stepWait(duration: number): Promise<void> {
    this.logger.info({ duration }, `Waiting ${duration} seconds`);
    await new Promise((resolve) => setTimeout(resolve, duration * 1000));
  }
}

