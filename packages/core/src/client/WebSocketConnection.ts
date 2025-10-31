/**
 * WebSocket Connection Management
 * Handles connection lifecycle, reconnection, and message transport
 */

import { EventEmitter } from 'node:events';

import WebSocket from 'ws';
import type { Logger } from 'pino';

import type { ConnectionOptions } from '../protocol/types.js';

export interface WebSocketConnectionEvents {
  open: () => void;
  close: (code: number, reason: string) => void;
  error: (error: Error) => void;
  message: (data: string) => void;
  reconnecting: (attempt: number) => void;
}

export declare interface WebSocketConnection {
  on<K extends keyof WebSocketConnectionEvents>(
    event: K,
    listener: WebSocketConnectionEvents[K]
  ): this;
  emit<K extends keyof WebSocketConnectionEvents>(
    event: K,
    ...args: Parameters<WebSocketConnectionEvents[K]>
  ): boolean;
}

export class WebSocketConnection extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private isManualClose = false;
  private pingInterval: NodeJS.Timeout | null = null;

  constructor(
    private options: ConnectionOptions,
    private logger: Logger
  ) {
    super();
  }

  /**
   * Connect to the WebSocket server
   */
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = this.buildUrl();
      this.logger.info({ url }, 'Connecting to WebSocket server');

      // Create WebSocket with options to match browser behavior
      const wsOptions = {
        // Explicitly disable compression
        perMessageDeflate: false,
        // Set headers similar to browser
        headers: {
          'User-Agent': 'OCPP-ChargePoint-Simulator/1.0',
        },
        // Follow redirects
        followRedirects: true,
        // Set max payload size
        maxPayload: 100 * 1024 * 1024, // 100MB
      };

      this.ws = new WebSocket(url, this.options.protocols || ['ocpp1.6'], wsOptions);

      this.ws.on('open', () => {
        this.logger.info({ 
          protocol: this.ws?.protocol,
          readyState: this.ws?.readyState,
          extensions: this.ws?.extensions 
        }, 'WebSocket connection established');
        this.reconnectAttempts = 0;
        this.startPingInterval();
        this.emit('open');
        resolve();
      });

      this.ws.on('message', (data: Buffer) => {
        const message = data.toString();
        this.logger.debug({ message }, 'Received message');
        this.emit('message', message);
      });

      this.ws.on('close', (code: number, reason: Buffer) => {
        const reasonStr = reason.toString();
        this.logger.info({ code, reason: reasonStr }, 'WebSocket connection closed');
        this.stopPingInterval();
        this.emit('close', code, reasonStr);

        if (!this.isManualClose) {
          this.scheduleReconnect();
        }
      });

      this.ws.on('error', (error: Error) => {
        this.logger.error({ error }, 'WebSocket error');
        this.emit('error', error);
        reject(error);
      });

      this.ws.on('pong', () => {
        this.logger.debug('Received pong');
      });
    });
  }

  /**
   * Send a message through the WebSocket
   */
  send(message: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected');
    }

    this.logger.debug({ message }, 'Sending message');
    // Explicitly send as text (not binary) to match browser behavior
    this.ws.send(message, { binary: false, compress: false });
  }

  /**
   * Close the WebSocket connection
   */
  close(code = 1000, reason = 'Normal closure'): void {
    this.isManualClose = true;
    this.stopPingInterval();

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close(code, reason);
      this.ws = null;
    }
  }

  /**
   * Check if the connection is open
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Build the WebSocket URL
   */
  private buildUrl(): string {
    const { url, chargePointId } = this.options;
    const separator = url.endsWith('/') ? '' : '/';
    return `${url}${separator}${chargePointId}`;
  }

  /**
   * Schedule a reconnection attempt
   */
  private scheduleReconnect(): void {
    const maxAttempts = this.options.maxReconnectAttempts ?? Infinity;
    const interval = this.options.reconnectInterval ?? 5000;

    if (this.reconnectAttempts >= maxAttempts) {
      this.logger.error('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    this.logger.info(
      { attempt: this.reconnectAttempts, maxAttempts },
      'Scheduling reconnection'
    );

    this.emit('reconnecting', this.reconnectAttempts);

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch((error: Error) => {
        this.logger.error({ error }, 'Reconnection failed');
      });
    }, interval);
  }

  /**
   * Start sending periodic ping messages
   */
  private startPingInterval(): void {
    const interval = this.options.pingInterval ?? 30000;

    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.logger.debug('Sending ping');
        this.ws.ping();
      }
    }, interval);
  }

  /**
   * Stop sending ping messages
   */
  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}

