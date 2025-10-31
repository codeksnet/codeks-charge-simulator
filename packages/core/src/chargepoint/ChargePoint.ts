/**
 * Charge Point
 * Main charge point implementation with OCPP 1.6 operations
 */

import { EventEmitter } from 'node:events';

import type { Logger } from 'pino';

import { OcppClient } from '../client/OcppClient.js';
import { Connector } from './Connector.js';
import { Configuration } from './Configuration.js';
import {
  type ChargePointConfig,
  type ConnectionOptions,
  type BootNotificationRequest,
  type BootNotificationResponse,
  type HeartbeatRequest,
  type HeartbeatResponse,
  type AuthorizeRequest,
  type AuthorizeResponse,
  type StartTransactionRequest,
  type StartTransactionResponse,
  type StopTransactionRequest,
  type StopTransactionResponse,
  type StatusNotificationRequest,
  type StatusNotificationResponse,
  type MeterValuesRequest,
  type MeterValuesResponse,
  RegistrationStatus,
  Measurand,
  ChargePointStatus,
} from '../protocol/types.js';

export class ChargePoint extends EventEmitter {
  private client: OcppClient;
  private config: ChargePointConfig;
  private configuration: Configuration;
  private connectors: Map<number, Connector>;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private _isRegistered = false;

  constructor(
    config: ChargePointConfig,
    connectionOptions: ConnectionOptions,
    logger: Logger
  ) {
    super();
    this.config = config;
    this.configuration = new Configuration(config.configurationKeys);
    this.connectors = new Map();
    this.client = new OcppClient(connectionOptions, logger);

    // Initialize connectors
    for (let i = 1; i <= config.numberOfConnectors; i++) {
      const connector = new Connector({ id: i });
      this.connectors.set(i, connector);
      this.setupConnectorHandlers(connector);
    }

    this.setupClientHandlers();
  }

  /**
   * Connect to the OCPP server
   */
  async connect(): Promise<void> {
    await this.client.connect();
  }

  /**
   * Disconnect from the OCPP server
   */
  disconnect(): void {
    this.stopHeartbeat();
    this.client.disconnect();
  }

  /**
   * Check if the charge point is registered with the server
   */
  get isRegistered(): boolean {
    return this._isRegistered;
  }

  /**
   * Send BootNotification
   */
  async boot(): Promise<BootNotificationResponse> {
    const request: BootNotificationRequest = {
      chargePointVendor: this.config.chargePointVendor,
      chargePointModel: this.config.chargePointModel,
      chargePointSerialNumber: this.config.chargePointSerialNumber,
      chargeBoxSerialNumber: this.config.chargeBoxSerialNumber,
      firmwareVersion: this.config.firmwareVersion,
      iccid: this.config.iccid,
      imsi: this.config.imsi,
      meterType: this.config.meterType,
      meterSerialNumber: this.config.meterSerialNumber,
    };

    const response = await this.client.call<
      BootNotificationRequest,
      BootNotificationResponse
    >('BootNotification', request);

    if (response.status === RegistrationStatus.Accepted) {
      this._isRegistered = true;
      this.startHeartbeat(response.interval);

      // Send initial status for all connectors
      await this.sendInitialStatus();
    }

    return response;
  }

  /**
   * Authorize an ID tag
   */
  async authorize(idTag: string): Promise<AuthorizeResponse> {
    const request: AuthorizeRequest = { idTag };
    return await this.client.call<AuthorizeRequest, AuthorizeResponse>(
      'Authorize',
      request
    );
  }

  /**
   * Start a transaction
   */
  async startTransaction(
    connectorId: number,
    idTag: string,
    meterStart = 0,
    reservationId?: number
  ): Promise<number> {
    const connector = this.getConnector(connectorId);

    if (!connector.isAvailable) {
      throw new Error(`Connector ${connectorId} is not available`);
    }

    const request: StartTransactionRequest = {
      connectorId,
      idTag,
      meterStart,
      timestamp: new Date().toISOString(),
      reservationId,
    };

    const response = await this.client.call<
      StartTransactionRequest,
      StartTransactionResponse
    >('StartTransaction', request);

    const transactionId = response.transactionId;
    connector.startTransaction(transactionId, idTag, meterStart);

    // Transition to Charging status
    await this.sendStatusNotification(connectorId, ChargePointStatus.Charging);

    return transactionId;
  }

  /**
   * Stop a transaction
   */
  async stopTransaction(
    connectorId: number,
    reason = 'Local'
  ): Promise<StopTransactionResponse> {
    const connector = this.getConnector(connectorId);

    if (!connector.hasTransaction) {
      throw new Error(`Connector ${connectorId} has no active transaction`);
    }

    const transaction = connector.transaction!;
    const meterStop = connector.getCurrentMeterValue();

    const request: StopTransactionRequest = {
      transactionId: transaction.id,
      meterStop,
      timestamp: new Date().toISOString(),
      reason,
      idTag: transaction.idTag,
    };

    const response = await this.client.call<
      StopTransactionRequest,
      StopTransactionResponse
    >('StopTransaction', request);

    connector.stopTransaction(meterStop);

    return response;
  }

  /**
   * Send status notification
   */
  async sendStatusNotification(
    connectorId: number,
    status: ChargePointStatus,
    errorCode = 'NoError'
  ): Promise<void> {
    const connector = this.getConnector(connectorId);
    connector.setStatus(status, errorCode);

    const request: StatusNotificationRequest = {
      connectorId,
      errorCode,
      status,
      timestamp: new Date().toISOString(),
    };

    await this.client.call<
      StatusNotificationRequest,
      StatusNotificationResponse
    >('StatusNotification', request);
  }

  /**
   * Send meter values
   */
  async sendMeterValues(
    connectorId: number,
    transactionId?: number
  ): Promise<void> {
    const connector = this.getConnector(connectorId);

    const request: MeterValuesRequest = {
      connectorId,
      transactionId,
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: connector.getCurrentMeterValue().toString(),
              measurand: Measurand.EnergyActiveImportRegister,
              unit: 'Wh',
            },
          ],
        },
      ],
    };

    await this.client.call<MeterValuesRequest, MeterValuesResponse>(
      'MeterValues',
      request
    );
  }

  /**
   * Get a connector
   */
  getConnector(id: number): Connector {
    const connector = this.connectors.get(id);
    if (!connector) {
      throw new Error(`Connector ${id} not found`);
    }
    return connector;
  }

  /**
   * Get all connectors
   */
  getConnectors(): Connector[] {
    return Array.from(this.connectors.values());
  }

  /**
   * Get configuration
   */
  getConfiguration(): Configuration {
    return this.configuration;
  }

  /**
   * Setup client event handlers
   */
  private setupClientHandlers(): void {
    this.client.on('connected', () => {
      this.emit('connected');
    });

    this.client.on('disconnected', () => {
      this._isRegistered = false;
      this.stopHeartbeat();
      this.emit('disconnected');
    });

    this.client.on('error', (error: Error) => {
      this.emit('error', error);
    });
  }

  /**
   * Setup connector event handlers
   */
  private setupConnectorHandlers(connector: Connector): void {
    connector.on('statusChanged', async (event: { connectorId: number; newStatus: ChargePointStatus; errorCode: string }) => {
      await this.sendStatusNotification(
        event.connectorId,
        event.newStatus,
        event.errorCode
      );
    });
  }

  /**
   * Start heartbeat interval
   */
  private startHeartbeat(interval: number): void {
    this.stopHeartbeat();

    const intervalMs = interval * 1000;
    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat().catch((error: Error) => {
        this.emit('error', error);
      });
    }, intervalMs);
  }

  /**
   * Stop heartbeat interval
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Send heartbeat
   */
  private async sendHeartbeat(): Promise<void> {
    await this.client.call<HeartbeatRequest, HeartbeatResponse>(
      'Heartbeat',
      {}
    );
  }

  /**
   * Send initial status for all connectors
   */
  private async sendInitialStatus(): Promise<void> {
    // Send status for charge point (connector 0)
    await this.sendStatusNotification(0, ChargePointStatus.Available);

    // Send status for all connectors
    for (const connector of this.connectors.values()) {
      await this.sendStatusNotification(
        connector.id,
        connector.status,
        connector.errorCode
      );
    }
  }
}

