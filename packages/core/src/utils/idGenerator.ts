/**
 * ID Generator for OCPP messages
 */

import { randomUUID } from 'node:crypto';

export class IdGenerator {
  private counter = 0;

  /**
   * Generate a unique message ID (UUID v4)
   */
  generateMessageId(): string {
    return randomUUID();
  }

  /**
   * Generate a sequential transaction ID
   */
  generateTransactionId(): number {
    return ++this.counter;
  }

  /**
   * Reset the counter
   */
  reset(): void {
    this.counter = 0;
  }
}

