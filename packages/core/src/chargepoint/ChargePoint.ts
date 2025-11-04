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
  type ChangeConfigurationRequest,
  type ChangeConfigurationResponse,
  type ChangeAvailabilityRequest,
  type ChangeAvailabilityResponse,
  type GetConfigurationRequest,
  type GetConfigurationResponse,
  type RemoteStartTransactionRequest,
  type RemoteStartTransactionResponse,
  type RemoteStopTransactionRequest,
  type RemoteStopTransactionResponse,
  type ResetRequest,
  type ResetResponse,
  type UnlockConnectorRequest,
  type UnlockConnectorResponse,
  type ClearCacheRequest,
  type ClearCacheResponse,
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
    // Initialize configuration with NumberOfConnectors set to actual count
    const configKeys = {
      ...config.configurationKeys,
      NumberOfConnectors: config.numberOfConnectors.toString(),
    };
    this.configuration = new Configuration(configKeys);
    this.connectors = new Map();
    this.client = new OcppClient(connectionOptions, logger);

    // Initialize connectors
    for (let i = 0; i <= config.numberOfConnectors; i++) {
      const connector = new Connector({ id: i });
      this.connectors.set(i, connector);
      this.setupConnectorHandlers(connector);
    }

    this.setupClientHandlers();
    this.setupRequestHandlers();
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
    // Connector 0 is a logical connector and cannot have transactions
    if (connectorId === 0) {
      throw new Error('Cannot start transaction on Connector 0 (logical connector)');
    }

    const connector = this.getConnector(connectorId);

    // Allow starting transaction if connector is Available or Preparing
    // Preparing means vehicle is plugged in and waiting for authorization
    if (!connector.isAvailable && connector.status !== ChargePointStatus.Preparing) {
      throw new Error(`Connector ${connectorId} is not available (status: ${connector.status})`);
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
    // Connector 0 is a logical connector and cannot have transactions
    if (connectorId === 0) {
      throw new Error('Connector 0 cannot have transactions');
    }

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
    // Validate status for Connector 0 (logical connector)
    if (connectorId === 0) {
      this.validateLogicalConnectorStatus(status);
    }

    // Update connector state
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
   * Validate status values for logical connector (Connector 0)
   * Only Available, Unavailable, Faulted are allowed for Connector 0
   */
  private validateLogicalConnectorStatus(status: ChargePointStatus): void {
    const allowedStatuses: ChargePointStatus[] = [
      ChargePointStatus.Available,
      ChargePointStatus.Unavailable,
      ChargePointStatus.Faulted,
    ];

    if (!allowedStatuses.includes(status)) {
      throw new Error(
        `Invalid status '${status}' for Connector 0 (logical connector). ` +
        `Only Available, Unavailable, and Faulted are allowed.`
      );
    }
  }

  /**
   * Send StatusNotification for entire Charge Point (Connector 0)
   */
  async sendChargePointStatus(
    status: ChargePointStatus.Available | ChargePointStatus.Unavailable | ChargePointStatus.Faulted,
    errorCode = 'NoError'
  ): Promise<void> {
    await this.sendStatusNotification(0, status, errorCode);
  }

  /**
   * Send meter values
   */
  async sendMeterValues(
    connectorId: number,
    transactionId?: number
  ): Promise<void> {
    let meterValue: number;

    if (connectorId === 0) {
      // Connector 0 is the main energy meter (aggregate of all connectors)
      // Calculate aggregate meter value from all physical connectors
      meterValue = this.getPhysicalConnectors().reduce(
        (sum, connector) => sum + connector.getCurrentMeterValue(),
        0
      );
      
      // Per OCPP 1.6 Errata: When reporting Meter Values for connectorId 0 
      // (the main energy meter) it is RECOMMENDED NOT to add a TransactionId
      if (transactionId !== undefined) {
        throw new Error(
          'TransactionId should not be included in MeterValues for Connector 0 (main energy meter)'
        );
      }
    } else {
      const connector = this.getConnector(connectorId);
      meterValue = connector.getCurrentMeterValue();
      
      // For physical connectors with active transactions, transactionId should be set
      if (connector.hasTransaction && transactionId === undefined) {
        transactionId = connector.transaction!.id;
      }
    }

    const request: MeterValuesRequest = {
      connectorId,
      transactionId,
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: meterValue.toString(),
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
   * Send MeterValues for main energy meter (Connector 0)
   * Reports aggregate meter values from all physical connectors
   */
  async sendMainMeterValues(
    meterValue?: number,
    measurand: Measurand = Measurand.EnergyActiveImportRegister
  ): Promise<void> {
    // Calculate aggregate if not provided
    const aggregateValue = meterValue ?? this.getPhysicalConnectors().reduce(
      (sum, connector) => sum + connector.getCurrentMeterValue(),
      0
    );

    const request: MeterValuesRequest = {
      connectorId: 0,
      // No transactionId for Connector 0 per OCPP 1.6 Errata
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: aggregateValue.toString(),
              measurand,
              unit: 'Wh',
              context: 'Sample.Periodic',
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
   * Send MeterValues for a specific connector during transaction
   */
  async sendConnectorMeterValues(
    connectorId: number,
    transactionId?: number
  ): Promise<void> {
    if (connectorId === 0) {
      throw new Error('Use sendMainMeterValues() for Connector 0');
    }

    await this.sendMeterValues(connectorId, transactionId);
  }

  /**
   * Get a connector by ID
   * @param id - 0 for logical connector (entire charge point), 1+ for physical connectors
   */
  getConnector(id: number): Connector {
    const connector = this.connectors.get(id);
    if (!connector) {
      throw new Error(`Connector ${id} does not exist`);
    }
    return connector;
  }

  /**
   * Get the logical connector (Connector 0)
   * Represents the entire Charge Point
   */
  getLogicalConnector(): Connector {
    return this.getConnector(0);
  }

  /**
   * Get all physical connectors (1+)
   * Excludes the logical connector (Connector 0)
   */
  getPhysicalConnectors(): Connector[] {
    return Array.from(this.connectors.values()).filter(c => c.id > 0);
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
   * Setup request handlers for server-initiated commands
   */
  private setupRequestHandlers(): void {
    this.client.on('request', async (action, payload, respond) => {
      try {
        let response: any;

        switch (action) {
          case 'ChangeConfiguration':
            response = await this.handleChangeConfiguration(
              payload as ChangeConfigurationRequest
            );
            break;

          case 'ChangeAvailability':
            response = await this.handleChangeAvailability(
              payload as ChangeAvailabilityRequest
            );
            break;

          case 'GetConfiguration':
            response = await this.handleGetConfiguration(
              payload as GetConfigurationRequest
            );
            break;

          case 'RemoteStartTransaction':
            response = await this.handleRemoteStartTransaction(
              payload as RemoteStartTransactionRequest
            );
            break;

          case 'RemoteStopTransaction':
            response = await this.handleRemoteStopTransaction(
              payload as RemoteStopTransactionRequest
            );
            break;

          case 'Reset':
            response = await this.handleReset(payload as ResetRequest);
            break;

          case 'UnlockConnector':
            response = await this.handleUnlockConnector(
              payload as UnlockConnectorRequest
            );
            break;

          case 'ClearCache':
            response = await this.handleClearCache(
              payload as ClearCacheRequest
            );
            break;

          default:
            throw new Error(`Unsupported action: ${action}`);
        }

        respond(response);
      } catch (error) {
        this.emit('error', error);
        throw error;
      }
    });
  }

  /**
   * Handle ChangeConfiguration request
   */
  private async handleChangeConfiguration(
    request: ChangeConfigurationRequest
  ): Promise<ChangeConfigurationResponse> {
    const { key, value } = request;

    // Check if key exists and is readonly
    if (this.configuration.has(key) && this.configuration.isReadonly(key)) {
      return { status: 'Rejected' };
    }

    // Try to set the configuration value
    const success = this.configuration.set(key, value);

    if (success) {
      // Emit configuration changed event
      this.emit('configurationChanged', { key, value });
      return { status: 'Accepted' };
    }

    return { status: 'NotSupported' };
  }

  /**
   * Handle ChangeAvailability request
   */
  private async handleChangeAvailability(
    request: ChangeAvailabilityRequest
  ): Promise<ChangeAvailabilityResponse> {
    const { connectorId, type } = request;

    if (connectorId === 0) {
      // ChangeAvailability on Connector 0 affects the entire Charge Point
      return await this.changeChargePointAvailability(type);
    } else {
      // ChangeAvailability on specific connector
      return await this.changeConnectorAvailability(connectorId, type);
    }
  }

  /**
   * Change availability for entire Charge Point (Connector 0)
   */
  private async changeChargePointAvailability(
    type: 'Inoperative' | 'Operative'
  ): Promise<ChangeAvailabilityResponse> {
    // Check if any physical connector has an active transaction
    const hasActiveTransaction = this.getPhysicalConnectors().some(
      (c) => c.hasTransaction && c.isCharging
    );

    if (type === 'Inoperative' && hasActiveTransaction) {
      // Schedule the availability change for after transactions complete
      return { status: 'Scheduled' };
    }

    // Determine target status
    const status = type === 'Operative' 
      ? ChargePointStatus.Available 
      : ChargePointStatus.Unavailable;

    // Update Connector 0 (logical connector) first
    await this.sendStatusNotification(0, status);

    // Update all physical connectors
    for (const connector of this.getPhysicalConnectors()) {
      await this.sendStatusNotification(connector.id, status);
    }

    return { status: 'Accepted' };
  }

  /**
   * Change availability for a specific physical connector
   */
  private async changeConnectorAvailability(
    connectorId: number,
    type: 'Inoperative' | 'Operative'
  ): Promise<ChangeAvailabilityResponse> {
    const connector = this.connectors.get(connectorId);
    if (!connector) {
      return { status: 'Rejected' };
    }

    // Check if connector is in an active transaction
    if (connector.hasTransaction && connector.isCharging) {
      if (type === 'Inoperative') {
        // Schedule the availability change for after transaction completes
        return { status: 'Scheduled' };
      }
    }

    // Apply availability change
    const status = type === 'Operative' 
      ? ChargePointStatus.Available 
      : ChargePointStatus.Unavailable;
    
    await this.sendStatusNotification(connectorId, status);

    return { status: 'Accepted' };
  }

  /**
   * Handle GetConfiguration request
   */
  private async handleGetConfiguration(
    request: GetConfigurationRequest
  ): Promise<GetConfigurationResponse> {
    const { key } = request;

    const configurationKeys = this.configuration.getAll(key);
    const unknownKeys = key
      ? this.configuration.getUnknownKeys(key)
      : undefined;

    return {
      configurationKey: configurationKeys.length > 0 ? configurationKeys : undefined,
      unknownKey: unknownKeys && unknownKeys.length > 0 ? unknownKeys : undefined,
    };
  }

  /**
   * Handle RemoteStartTransaction request
   */
  private async handleRemoteStartTransaction(
    request: RemoteStartTransactionRequest
  ): Promise<RemoteStartTransactionResponse> {
    const { idTag, connectorId } = request;

    try {
      // If connectorId is specified, use it; otherwise find first available
      let targetConnectorId = connectorId;

      if (!targetConnectorId) {
        // Find first available physical connector (exclude Connector 0)
        // Accept connectors that are Available or Preparing (vehicle plugged in)
        const availableConnector = this.getPhysicalConnectors().find(
          (c) => c.isAvailable || c.status === ChargePointStatus.Preparing
        );
        if (!availableConnector) {
          return { status: 'Rejected' };
        }
        targetConnectorId = availableConnector.id;
      }

      // Reject if trying to start transaction on Connector 0
      if (targetConnectorId === 0) {
        return { status: 'Rejected' };
      }

      const connector = this.connectors.get(targetConnectorId);
      // Allow RemoteStartTransaction on Available or Preparing connectors
      // Preparing means vehicle is plugged in and waiting for authorization
      if (!connector || !(connector.isAvailable || connector.status === ChargePointStatus.Preparing)) {
        return { status: 'Rejected' };
      }

      // Start the transaction
      await this.startTransaction(targetConnectorId, idTag);

      return { status: 'Accepted' };
    } catch (error) {
      return { status: 'Rejected' };
    }
  }

  /**
   * Handle RemoteStopTransaction request
   */
  private async handleRemoteStopTransaction(
    request: RemoteStopTransactionRequest
  ): Promise<RemoteStopTransactionResponse> {
    const { transactionId } = request;

    try {
      // Find physical connector with this transaction (Connector 0 cannot have transactions)
      const targetConnector = this.getPhysicalConnectors().find(
        (c) => c.hasTransaction && c.transaction!.id === transactionId
      );

      if (!targetConnector) {
        return { status: 'Rejected' };
      }

      // Stop the transaction
      await this.stopTransaction(targetConnector.id, 'Remote');

      return { status: 'Accepted' };
    } catch (error) {
      return { status: 'Rejected' };
    }
  }

  /**
   * Handle Reset request
   */
  private async handleReset(
    request: ResetRequest
  ): Promise<ResetResponse> {
    const { type } = request;

    // Emit reset event
    this.emit('reset', { type });

    // For soft reset, we just restart heartbeat and clear transactions
    // For hard reset, we would need to disconnect and reconnect
    if (type === 'Soft') {
      // Stop all transactions on physical connectors only (Connector 0 cannot have transactions)
      for (const connector of this.getPhysicalConnectors()) {
        if (connector.hasTransaction) {
          try {
            await this.stopTransaction(connector.id, 'Reset');
          } catch {
            // Ignore errors when stopping transactions during reset
          }
        }
        connector.reset();
      }

      // Reset Connector 0 (logical connector) as well
      this.getLogicalConnector().reset();

      // Restart heartbeat with default interval
      this.startHeartbeat(300); // Default 300 seconds

      return { status: 'Accepted' };
    } else if (type === 'Hard') {
      // For hard reset, we accept but the caller should handle reconnection
      // In a real implementation, we might disconnect and reconnect
      return { status: 'Accepted' };
    }

    return { status: 'Rejected' };
  }

  /**
   * Handle UnlockConnector request
   */
  private async handleUnlockConnector(
    request: UnlockConnectorRequest
  ): Promise<UnlockConnectorResponse> {
    const { connectorId } = request;

    // Connector 0 is a logical reference for the charge point (all connectors)
    // UnlockConnector should not be used with connectorId 0
    if (connectorId === 0) {
      return { status: 'NotSupported' };
    }

    const connector = this.connectors.get(connectorId);
    if (!connector) {
      return { status: 'UnlockFailed' };
    }

    // In a real implementation, this would trigger physical unlock
    // For simulation, we just return success
    // If connector is available and not locked, unlock is successful
    if (connector.isAvailable || connector.status === ChargePointStatus.Preparing) {
      return { status: 'Unlocked' };
    }

    // If connector is charging, we can't unlock it
    if (connector.isCharging) {
      return { status: 'UnlockFailed' };
    }

    return { status: 'Unlocked' };
  }

  /**
   * Handle ClearCache request
   */
  private async handleClearCache(
    _request: ClearCacheRequest
  ): Promise<ClearCacheResponse> {
    // In a real implementation, this would clear the authorization cache
    // For simulation, we just return accepted
    this.emit('cacheCleared', {});
    return { status: 'Accepted' };
  }

  /**
   * Setup connector event handlers
   */
  private setupConnectorHandlers(connector: Connector): void {
    connector.on('statusChanged', async (event: { connectorId: number; oldStatus: ChargePointStatus; newStatus: ChargePointStatus; errorCode: string }) => {
      // Emit to external listeners first (for CLI display, etc.)
      this.emit('connectorStatusChanged', event);
      
      // Then send to OCPP server
      await this.sendStatusNotification(
        event.connectorId,
        event.newStatus,
        event.errorCode
      );
    });

    connector.on('transactionStarted', (event: { connectorId: number; transactionId: number; idTag: string }) => {
      this.emit('transactionStarted', event);
    });

    connector.on('transactionStopped', (event: { connectorId: number; transactionId: number; meterStop: number }) => {
      this.emit('transactionStopped', event);
    });

    connector.on('meterValueUpdated', (event: { connectorId: number; transactionId: number; meterValue: number }) => {
      this.emit('meterValueUpdated', event);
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
    // Send status for Connector 0 (logical connector - entire charge point)
    await this.sendStatusNotification(0, ChargePointStatus.Available);

    // Send status for all physical connectors
    for (const connector of this.getPhysicalConnectors()) {
      await this.sendStatusNotification(
        connector.id,
        connector.status,
        connector.errorCode
      );
    }
  }
}

