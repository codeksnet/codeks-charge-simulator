/**
 * Configuration Management
 * Manages OCPP 1.6 configuration keys
 */

import type { KeyValue } from '../protocol/types.js';

export interface ConfigurationKey {
  key: string;
  value: string;
  readonly: boolean;
}

/**
 * Default OCPP 1.6 configuration keys
 */
const DEFAULT_CONFIG: Record<string, ConfigurationKey> = {
  AllowOfflineTxForUnknownId: {
    key: 'AllowOfflineTxForUnknownId',
    value: 'false',
    readonly: false,
  },
  AuthorizationCacheEnabled: {
    key: 'AuthorizationCacheEnabled',
    value: 'true',
    readonly: false,
  },
  AuthorizeRemoteTxRequests: {
    key: 'AuthorizeRemoteTxRequests',
    value: 'true',
    readonly: false,
  },
  ClockAlignedDataInterval: {
    key: 'ClockAlignedDataInterval',
    value: '0',
    readonly: false,
  },
  ConnectionTimeOut: {
    key: 'ConnectionTimeOut',
    value: '60',
    readonly: false,
  },
  HeartbeatInterval: {
    key: 'HeartbeatInterval',
    value: '300',
    readonly: false,
  },
  MeterValueSampleInterval: {
    key: 'MeterValueSampleInterval',
    value: '60',
    readonly: false,
  },
  MeterValuesAlignedData: {
    key: 'MeterValuesAlignedData',
    value: 'Energy.Active.Import.Register',
    readonly: false,
  },
  MeterValuesSampledData: {
    key: 'MeterValuesSampledData',
    value: 'Energy.Active.Import.Register',
    readonly: false,
  },
  NumberOfConnectors: {
    key: 'NumberOfConnectors',
    value: '1',
    readonly: true,
  },
  ResetRetries: {
    key: 'ResetRetries',
    value: '3',
    readonly: false,
  },
  StopTransactionOnInvalidId: {
    key: 'StopTransactionOnInvalidId',
    value: 'true',
    readonly: false,
  },
  TransactionMessageAttempts: {
    key: 'TransactionMessageAttempts',
    value: '3',
    readonly: false,
  },
  TransactionMessageRetryInterval: {
    key: 'TransactionMessageRetryInterval',
    value: '60',
    readonly: false,
  },
  UnlockConnectorOnEVSideDisconnect: {
    key: 'UnlockConnectorOnEVSideDisconnect',
    value: 'true',
    readonly: false,
  },
  WebSocketPingInterval: {
    key: 'WebSocketPingInterval',
    value: '30',
    readonly: false,
  },
};

export class Configuration {
  private config: Map<string, ConfigurationKey>;

  constructor(customConfig?: Record<string, string>) {
    this.config = new Map();

    // Load default configuration
    for (const [key, value] of Object.entries(DEFAULT_CONFIG)) {
      this.config.set(key, { ...value });
    }

    // Apply custom configuration
    // Note: During initialization, we allow setting readonly values
    // (e.g., NumberOfConnectors) to match the actual hardware configuration
    if (customConfig) {
      for (const [key, value] of Object.entries(customConfig)) {
        if (this.config.has(key)) {
          const configKey = this.config.get(key)!;
          // Allow setting readonly values during initialization
            configKey.value = value;
        } else {
          // Add custom key
          this.config.set(key, {
            key,
            value,
            readonly: false,
          });
        }
      }
    }
  }

  /**
   * Get a configuration value
   */
  get(key: string): string | undefined {
    return this.config.get(key)?.value;
  }

  /**
   * Get a configuration value as a number
   */
  getNumber(key: string, defaultValue = 0): number {
    const value = this.get(key);
    return value ? parseInt(value, 10) : defaultValue;
  }

  /**
   * Get a configuration value as a boolean
   */
  getBoolean(key: string, defaultValue = false): boolean {
    const value = this.get(key);
    return value ? value.toLowerCase() === 'true' : defaultValue;
  }

  /**
   * Set a configuration value
   */
  set(key: string, value: string): boolean {
    const configKey = this.config.get(key);

    if (!configKey) {
      // Create new custom key
      this.config.set(key, {
        key,
        value,
        readonly: false,
      });
      return true;
    }

    if (configKey.readonly) {
      return false;
    }

    configKey.value = value;
    return true;
  }

  /**
   * Get all configuration keys
   */
  getAll(keys?: string[]): KeyValue[] {
    const result: KeyValue[] = [];

    if (keys && keys.length > 0) {
      // Return only requested keys
      for (const key of keys) {
        const configKey = this.config.get(key);
        if (configKey) {
          result.push(configKey);
        }
      }
    } else {
      // Return all keys
      for (const configKey of this.config.values()) {
        result.push(configKey);
      }
    }

    return result;
  }

  /**
   * Get unknown keys from a list
   */
  getUnknownKeys(keys: string[]): string[] {
    return keys.filter((key) => !this.config.has(key));
  }

  /**
   * Check if a key exists
   */
  has(key: string): boolean {
    return this.config.has(key);
  }

  /**
   * Check if a key is readonly
   */
  isReadonly(key: string): boolean {
    return this.config.get(key)?.readonly ?? false;
  }
}

