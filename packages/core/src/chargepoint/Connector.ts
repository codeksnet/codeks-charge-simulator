/**
 * Connector Management
 * Represents a single connector on a charge point
 */

import { EventEmitter } from 'node:events';

import { ChargePointStatus } from '../protocol/types.js';

export interface ConnectorConfig {
  id: number;
  type?: string;
  maxPower?: number;
}

export interface Transaction {
  id: number;
  idTag: string;
  startTime: Date;
  startMeterValue: number;
  currentMeterValue: number;
}

export class Connector extends EventEmitter {
  private _status: ChargePointStatus;
  private _transaction: Transaction | null = null;
  private _errorCode: string = 'NoError';

  constructor(private config: ConnectorConfig) {
    super();
    this._status = ChargePointStatus.Available;
  }

  get id(): number {
    return this.config.id;
  }

  get status(): ChargePointStatus {
    return this._status;
  }

  get transaction(): Transaction | null {
    return this._transaction;
  }

  get errorCode(): string {
    return this._errorCode;
  }

  get isAvailable(): boolean {
    return this._status === ChargePointStatus.Available;
  }

  get isCharging(): boolean {
    return this._status === ChargePointStatus.Charging;
  }

  get hasTransaction(): boolean {
    return this._transaction !== null;
  }

  /**
   * Check if this is the logical connector (Connector 0)
   */
  isLogical(): boolean {
    return this.id === 0;
  }

  /**
   * Check if this is a physical connector (1+)
   */
  isPhysical(): boolean {
    return this.id > 0;
  }

  /**
   * Set connector status
   */
  setStatus(status: ChargePointStatus, errorCode = 'NoError'): void {
    // Validate status for Connector 0 (logical connector)
    if (this.isLogical()) {
      this.validateLogicalConnectorStatus(status);
    }

    const oldStatus = this._status;
    
    // Only update and emit if status actually changed
    if (oldStatus === status && this._errorCode === errorCode) {
      return;
    }
    
    this._status = status;
    this._errorCode = errorCode;

    this.emit('statusChanged', {
      connectorId: this.id,
      oldStatus,
      newStatus: status,
      errorCode,
    });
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
   * Start a transaction
   * Only allowed for physical connectors (1+)
   */
  startTransaction(
    transactionId: number,
    idTag: string,
    meterStart: number
  ): void {
    if (this.isLogical()) {
      throw new Error('Cannot start transaction on Connector 0 (logical connector)');
    }

    if (this._transaction) {
      throw new Error(`Connector ${this.id} already has an active transaction`);
    }

    this._transaction = {
      id: transactionId,
      idTag,
      startTime: new Date(),
      startMeterValue: meterStart,
      currentMeterValue: meterStart,
    };

    this.setStatus(ChargePointStatus.Preparing);
    this.emit('transactionStarted', {
      connectorId: this.id,
      transactionId,
      idTag,
    });
  }

  /**
   * Stop the current transaction
   */
  stopTransaction(meterStop: number): Transaction {
    if (this.isLogical()) {
      throw new Error('Connector 0 cannot have transactions');
    }

    if (!this._transaction) {
      throw new Error(`Connector ${this.id} has no active transaction`);
    }

    const transaction = { ...this._transaction };
    transaction.currentMeterValue = meterStop;
    this._transaction = null;

    this.setStatus(ChargePointStatus.Finishing);
    this.emit('transactionStopped', {
      connectorId: this.id,
      transactionId: transaction.id,
      meterStop,
    });

    // Return to available after a brief delay
    setTimeout(() => {
      if (this._status === ChargePointStatus.Finishing) {
        this.setStatus(ChargePointStatus.Available);
      }
    }, 1000);

    return transaction;
  }

  /**
   * Update meter value for current transaction
   */
  updateMeterValue(value: number): void {
    if (!this._transaction) {
      throw new Error(`Connector ${this.id} has no active transaction`);
    }

    this._transaction.currentMeterValue = value;
    this.emit('meterValueUpdated', {
      connectorId: this.id,
      transactionId: this._transaction.id,
      meterValue: value,
    });
  }

  /**
   * Get current meter value
   */
  getCurrentMeterValue(): number {
    return this._transaction?.currentMeterValue ?? 0;
  }

  /**
   * Get energy consumed in current transaction (Wh)
   */
  getEnergyConsumed(): number {
    if (!this._transaction) {
      return 0;
    }
    return this._transaction.currentMeterValue - this._transaction.startMeterValue;
  }

  /**
   * Reset connector to available state
   */
  reset(): void {
    this._transaction = null;
    this.setStatus(ChargePointStatus.Available);
  }
}

