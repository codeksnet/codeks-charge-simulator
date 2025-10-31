/**
 * OCPP Client
 * Main client class for OCPP 1.6 communication
 */

import { EventEmitter } from 'node:events';

import type { Logger } from 'pino';

import { WebSocketConnection } from './WebSocketConnection.js';
import { IdGenerator } from '../utils/idGenerator.js';
import {
  MessageType,
  type OcppMessage,
  type CallMessage,
  type CallResultMessage,
  type CallErrorMessage,
  type ConnectionOptions,
  ErrorCode,
} from '../protocol/types.js';

export interface PendingRequest {
  resolve: (payload: Record<string, unknown>) => void;
  reject: (error: Error) => void;
  action: string;
  timestamp: number;
}

export class OcppClient extends EventEmitter {
  private connection: WebSocketConnection;
  private idGenerator: IdGenerator;
  private pendingRequests: Map<string, PendingRequest>;
  private readonly requestTimeout = 30000; // 30 seconds

  constructor(
    private options: ConnectionOptions,
    private logger: Logger
  ) {
    super();
    this.connection = new WebSocketConnection(options, logger);
    this.idGenerator = new IdGenerator();
    this.pendingRequests = new Map();

    this.setupConnectionHandlers();
  }

  /**
   * Connect to the OCPP server
   */
  async connect(): Promise<void> {
    await this.connection.connect();
  }

  /**
   * Disconnect from the OCPP server
   */
  disconnect(): void {
    this.connection.close();
  }

  /**
   * Send a CALL message and wait for response
   */
  async call<TRequest, TResponse>(
    action: string,
    payload: TRequest
  ): Promise<TResponse> {
    const messageId = this.idGenerator.generateMessageId();
    const message: CallMessage = [
      MessageType.CALL,
      messageId,
      action,
      payload as Record<string, unknown>,
    ];

    return new Promise((resolve, reject) => {
      // Store pending request
      this.pendingRequests.set(messageId, {
        resolve: resolve as (payload: Record<string, unknown>) => void,
        reject,
        action,
        timestamp: Date.now(),
      });

      // Set timeout
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(messageId);
        reject(new Error(`Request timeout for ${action}`));
      }, this.requestTimeout);

      // Send message
      try {
        const messageStr = JSON.stringify(message);
        this.connection.send(messageStr);

        // Clear timeout when resolved
        const originalResolve = resolve;
        resolve = ((value: TResponse) => {
          clearTimeout(timeout);
          originalResolve(value);
        }) as typeof resolve;
      } catch (error) {
        clearTimeout(timeout);
        this.pendingRequests.delete(messageId);
        reject(error);
      }
    });
  }

  /**
   * Setup connection event handlers
   */
  private setupConnectionHandlers(): void {
    this.connection.on('message', (data: string) => {
      this.handleMessage(data).catch((error: Error) => {
        this.logger.error({ error }, 'Error handling message');
      });
    });

    this.connection.on('open', () => {
      this.emit('connected');
    });

    this.connection.on('close', () => {
      this.emit('disconnected');
      this.rejectAllPendingRequests(new Error('Connection closed'));
    });

    this.connection.on('error', (error: Error) => {
      this.emit('error', error);
    });
  }

  /**
   * Handle incoming OCPP message
   */
  private async handleMessage(data: string): Promise<void> {
    try {
      const message = JSON.parse(data) as OcppMessage;
      const [messageTypeId, messageId] = message;

      switch (messageTypeId) {
        case MessageType.CALLRESULT:
          this.handleCallResult(message as CallResultMessage);
          break;
        case MessageType.CALLERROR:
          this.handleCallError(message as CallErrorMessage);
          break;
        case MessageType.CALL:
          await this.handleCall(message as CallMessage);
          break;
        default:
          this.logger.warn({ messageTypeId }, 'Unknown message type');
      }
    } catch (error) {
      this.logger.error({ error, data }, 'Failed to parse message');
    }
  }

  /**
   * Handle CALLRESULT message
   */
  private handleCallResult(message: CallResultMessage): void {
    const [, messageId, payload] = message;
    const pending = this.pendingRequests.get(messageId);

    if (pending) {
      this.pendingRequests.delete(messageId);
      pending.resolve(payload);
    } else {
      this.logger.warn({ messageId }, 'Received CALLRESULT for unknown request');
    }
  }

  /**
   * Handle CALLERROR message
   */
  private handleCallError(message: CallErrorMessage): void {
    const [, messageId, errorCode, errorDescription] = message;
    const pending = this.pendingRequests.get(messageId);

    if (pending) {
      this.pendingRequests.delete(messageId);
      pending.reject(
        new Error(`${errorCode}: ${errorDescription}`)
      );
    } else {
      this.logger.warn({ messageId }, 'Received CALLERROR for unknown request');
    }
  }

  /**
   * Handle incoming CALL message (request from server)
   */
  private async handleCall(message: CallMessage): Promise<void> {
    const [, messageId, action, payload] = message;

    try {
      // Emit event for handler to process
      const response = await this.handleRequest(action, payload);

      // Send CALLRESULT
      const resultMessage: CallResultMessage = [
        MessageType.CALLRESULT,
        messageId,
        response,
      ];
      this.connection.send(JSON.stringify(resultMessage));
    } catch (error) {
      // Send CALLERROR
      const errorMessage: CallErrorMessage = [
        MessageType.CALLERROR,
        messageId,
        ErrorCode.InternalError,
        error instanceof Error ? error.message : 'Unknown error',
        {},
      ];
      this.connection.send(JSON.stringify(errorMessage));
    }
  }

  /**
   * Handle request from server
   * Override this method or listen to 'request' event
   */
  protected async handleRequest(
    action: string,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    // Emit event for external handlers
    const response = await new Promise<Record<string, unknown>>(
      (resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error(`No handler for action: ${action}`));
        }, this.requestTimeout);

        this.emit('request', action, payload, (result: Record<string, unknown>) => {
          clearTimeout(timeout);
          resolve(result);
        });
      }
    );

    return response;
  }

  /**
   * Reject all pending requests
   */
  private rejectAllPendingRequests(error: Error): void {
    for (const [messageId, pending] of this.pendingRequests.entries()) {
      pending.reject(error);
      this.pendingRequests.delete(messageId);
    }
  }
}

