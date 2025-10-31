/**
 * Message Validator using JSON Schema
 */

import Ajv, { type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';

export class MessageValidator {
  private ajv: Ajv;
  private validators: Map<string, ValidateFunction>;

  constructor() {
    this.ajv = new Ajv({
      strict: false,
      allErrors: true,
    });
    addFormats(this.ajv);
    this.validators = new Map();
  }

  /**
   * Add a schema for validation
   */
  addSchema(action: string, schema: object): void {
    const validator = this.ajv.compile(schema);
    this.validators.set(action, validator);
  }

  /**
   * Validate a message payload against its schema
   */
  validate(action: string, payload: unknown): boolean {
    const validator = this.validators.get(action);
    if (!validator) {
      throw new Error(`No validator found for action: ${action}`);
    }

    const valid = validator(payload);
    if (!valid && validator.errors) {
      throw new Error(
        `Validation failed for ${action}: ${this.ajv.errorsText(validator.errors)}`
      );
    }

    return true;
  }

  /**
   * Check if a validator exists for an action
   */
  hasValidator(action: string): boolean {
    return this.validators.has(action);
  }
}

