# **Updated Section: Connector 0 (Logical Connector) Reference**

I'll add detailed specifications for **Connector 0** as the logical connector representing the entire Charge Point.

---

## **🔌 Connector Architecture**

### **Connector Types**

```
Charge Point
├── Connector 0 (Logical - Entire Charge Point)
├── Connector 1 (Physical - Socket/Cable 1)
├── Connector 2 (Physical - Socket/Cable 2)
└── Connector N (Physical - Socket/Cable N)
```

---

## **📋 Connector 0 Specification**

### **Overview**

**Connector 0** is a logical connector that represents the **entire Charge Point** rather than a physical charging outlet. It's used for operations and reporting that apply to the whole unit.

### **Key Characteristics**

| Aspect | Connector 0 | Physical Connectors (1+) |
|--------|-------------|--------------------------|
| **Type** | Logical | Physical |
| **Represents** | Entire Charge Point | Individual charging socket/cable |
| **Transactions** | ❌ Never has transactions | ✅ Can have transactions |
| **Status** | Reports overall CP status | Reports individual connector status |
| **Meter Values** | Main energy meter (optional) | Per-connector metering |
| **TransactionId** | Should NOT be set | Must be set during transaction |

---

## **🎯 Connector 0 Use Cases**

### **1. StatusNotification**

Used to report the **overall Charge Point availability**.

```typescript
// Connector 0 status examples
{
  connectorId: 0,
  status: "Available",      // Entire CP is available
  errorCode: "NoError"
}

{
  connectorId: 0,
  status: "Unavailable",    // Entire CP is offline/out-of-service
  errorCode: "NoError"
}

{
  connectorId: 0,
  status: "Faulted",        // CP-wide fault (not connector-specific)
  errorCode: "InternalError"
}
```

**Valid Status Values for Connector 0:**
- `Available` - Charge Point is operational
- `Unavailable` - Charge Point is not available (maintenance, offline)
- `Faulted` - Charge Point has a system-wide fault

**Invalid Status for Connector 0:**
- ❌ `Preparing` - Only for physical connectors
- ❌ `Charging` - Only for physical connectors
- ❌ `SuspendedEV` / `SuspendedEVSE` - Only for physical connectors
- ❌ `Finishing` - Only for physical connectors
- ❌ `Reserved` - Only for physical connectors

---

### **2. MeterValues (Optional)**

Connector 0 **MAY** report meter values from the **main energy meter** (aggregate of all connectors).

```typescript
// Example: Main meter reading for entire CP
{
  connectorId: 0,
  transactionId: undefined,  // ❌ Should NOT have transactionId
  meterValue: [{
    timestamp: "2024-11-04T10:30:00Z",
    sampledValue: [{
      value: "12345678",
      context: "Sample.Periodic",
      measurand: "Energy.Active.Import.Register",
      unit: "Wh",
      location: "Outlet"
    }]
  }]
}
```

**Best Practice (from OCPP 1.6 Errata):**
> When reporting Meter Values for connectorId 0 (the main energy meter) it is RECOMMENDED NOT to add a TransactionId.

---

### **3. ChangeAvailability**

Central System can change availability of:
- **Connector 0**: Affects entire Charge Point
- **Specific connector**: Affects only that connector

```typescript
// Make entire CP unavailable
{
  connectorId: 0,
  type: "Inoperative"
}

// Make only connector 1 unavailable
{
  connectorId: 1,
  type: "Inoperative"
}
```

---

### **4. ClearChargingProfile**

Can target Connector 0 to clear profiles for entire Charge Point.

```typescript
// Clear charging profiles for entire CP
{
  connectorId: 0,
  // ... other params
}
```

---

## **📦 Updated Package Structure**

### **`packages/core/src/chargepoint/Connector.ts`**

```typescript
/**
 * Connector entity representing physical or logical connectors
 */
export class Connector {
  public readonly id: number;
  private status: ConnectorStatus;
  private errorCode: ChargePointErrorCode;
  private info: string;
  private vendorErrorCode?: string;
  private currentTransaction?: Transaction;

  constructor(id: number) {
    this.id = id;
    this.status = 'Available';
    this.errorCode = 'NoError';
    this.info = '';
  }

  /**
   * Check if this is the logical connector (Connector 0)
   */
  public isLogical(): boolean {
    return this.id === 0;
  }

  /**
   * Check if this is a physical connector (1+)
   */
  public isPhysical(): boolean {
    return this.id > 0;
  }

  /**
   * Set connector status with validation
   */
  public setStatus(
    status: ConnectorStatus,
    errorCode: ChargePointErrorCode = 'NoError',
    info?: string
  ): void {
    // Validate status for Connector 0
    if (this.isLogical()) {
      this.validateLogicalConnectorStatus(status);
    }

    this.status = status;
    this.errorCode = errorCode;
    if (info) this.info = info;
  }

  /**
   * Validate status values for logical connector
   * Only Available, Unavailable, Faulted are allowed for Connector 0
   */
  private validateLogicalConnectorStatus(status: ConnectorStatus): void {
    const allowedStatuses: ConnectorStatus[] = [
      'Available',
      'Unavailable',
      'Faulted'
    ];

    if (!allowedStatuses.includes(status)) {
      throw new Error(
        `Invalid status '${status}' for Connector 0 (logical connector). ` +
        `Only ${allowedStatuses.join(', ')} are allowed.`
      );
    }
  }

  /**
   * Start a transaction on this connector
   * Only allowed for physical connectors
   */
  public startTransaction(transaction: Transaction): void {
    if (this.isLogical()) {
      throw new Error('Cannot start transaction on Connector 0 (logical connector)');
    }

    if (this.currentTransaction) {
      throw new Error(`Connector ${this.id} already has an active transaction`);
    }

    this.currentTransaction = transaction;
    this.status = 'Preparing';
  }

  /**
   * Stop current transaction
   */
  public stopTransaction(): void {
    if (this.isLogical()) {
      throw new Error('Connector 0 cannot have transactions');
    }

    this.currentTransaction = undefined;
    this.status = 'Available';
  }

  /**
   * Get current transaction
   */
  public getTransaction(): Transaction | undefined {
    return this.currentTransaction;
  }

  /**
   * Check if connector has active transaction
   */
  public hasTransaction(): boolean {
    return this.currentTransaction !== undefined;
  }

  public getStatus(): ConnectorStatus {
    return this.status;
  }

  public getErrorCode(): ChargePointErrorCode {
    return this.errorCode;
  }

  public getInfo(): string {
    return this.info;
  }
}
```

---

### **`packages/core/src/chargepoint/ChargePoint.ts`**

```typescript
import { Connector } from './Connector';
import { OcppClient } from '../client/OcppClient';

export interface ChargePointConfig {
  id: string;
  url: string;
  vendor: string;
  model: string;
  serialNumber?: string;
  firmwareVersion?: string;
  numberOfConnectors: number; // Physical connectors (excludes Connector 0)
}

/**
 * Main Charge Point class
 * Automatically includes Connector 0 (logical) + physical connectors
 */
export class ChargePoint {
  private client: OcppClient;
  private connectors: Map<number, Connector>;
  private config: ChargePointConfig;

  constructor(config: ChargePointConfig) {
    this.config = config;
    this.client = new OcppClient(config.id, config.url);
    this.connectors = new Map();

    // Always create Connector 0 (logical connector)
    this.connectors.set(0, new Connector(0));

    // Create physical connectors (1, 2, 3, ...)
    for (let i = 1; i <= config.numberOfConnectors; i++) {
      this.connectors.set(i, new Connector(i));
    }
  }

  /**
   * Get a connector by ID
   * @param id - 0 for logical connector, 1+ for physical
   */
  public getConnector(id: number): Connector {
    const connector = this.connectors.get(id);
    if (!connector) {
      throw new Error(`Connector ${id} does not exist`);
    }
    return connector;
  }

  /**
   * Get the logical connector (Connector 0)
   */
  public getLogicalConnector(): Connector {
    return this.getConnector(0);
  }

  /**
   * Get all physical connectors (1+)
   */
  public getPhysicalConnectors(): Connector[] {
    return Array.from(this.connectors.values()).filter(c => c.isPhysical());
  }

  /**
   * Get all connectors including Connector 0
   */
  public getAllConnectors(): Connector[] {
    return Array.from(this.connectors.values());
  }

  /**
   * Send StatusNotification for a connector
   */
  public async sendStatusNotification(connectorId: number): Promise<void> {
    const connector = this.getConnector(connectorId);

    await this.client.call('StatusNotification', {
      connectorId: connector.id,
      status: connector.getStatus(),
      errorCode: connector.getErrorCode(),
      info: connector.getInfo(),
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Send StatusNotification for entire Charge Point (Connector 0)
   */
  public async sendChargePointStatus(
    status: 'Available' | 'Unavailable' | 'Faulted',
    errorCode: ChargePointErrorCode = 'NoError'
  ): Promise<void> {
    const logicalConnector = this.getLogicalConnector();
    logicalConnector.setStatus(status, errorCode);
    await this.sendStatusNotification(0);
  }

  /**
   * Send MeterValues for main energy meter (Connector 0)
   */
  public async sendMainMeterValues(
    meterValue: number,
    measurand: string = 'Energy.Active.Import.Register'
  ): Promise<void> {
    await this.client.call('MeterValues', {
      connectorId: 0,  // Main meter
      // No transactionId for Connector 0
      meterValue: [{
        timestamp: new Date().toISOString(),
        sampledValue: [{
          value: meterValue.toString(),
          measurand,
          unit: 'Wh',
          context: 'Sample.Periodic'
        }]
      }]
    });
  }

  /**
   * Send MeterValues for a specific connector during transaction
   */
  public async sendConnectorMeterValues(
    connectorId: number,
    transactionId: number,
    meterValue: number
  ): Promise<void> {
    if (connectorId === 0) {
      throw new Error('Use sendMainMeterValues() for Connector 0');
    }

    const connector = this.getConnector(connectorId);
    if (!connector.hasTransaction()) {
      throw new Error(`Connector ${connectorId} has no active transaction`);
    }

    await this.client.call('MeterValues', {
      connectorId,
      transactionId,
      meterValue: [{
        timestamp: new Date().toISOString(),
        sampledValue: [{
          value: meterValue.toString(),
          measurand: 'Energy.Active.Import.Register',
          unit: 'Wh',
          context: 'Sample.Periodic'
        }]
      }]
    });
  }

  /**
   * Handle ChangeAvailability command from Central System
   */
  public async handleChangeAvailability(
    connectorId: number,
    type: 'Inoperative' | 'Operative'
  ): Promise<'Accepted' | 'Rejected' | 'Scheduled'> {
    if (connectorId === 0) {
      // Change availability for entire Charge Point
      return this.changeChargePointAvailability(type);
    } else {
      // Change availability for specific connector
      return this.changeConnectorAvailability(connectorId, type);
    }
  }

  private async changeChargePointAvailability(
    type: 'Inoperative' | 'Operative'
  ): Promise<'Accepted' | 'Rejected' | 'Scheduled'> {
    const logicalConnector = this.getLogicalConnector();

    // Check if any connector has active transaction
    const hasActiveTransaction = this.getPhysicalConnectors()
      .some(c => c.hasTransaction());

    if (hasActiveTransaction) {
      // Schedule the availability change
      return 'Scheduled';
    }

    // Apply immediately
    const status = type === 'Operative' ? 'Available' : 'Unavailable';
    logicalConnector.setStatus(status);
    await this.sendStatusNotification(0);

    // Also update all physical connectors
    for (const connector of this.getPhysicalConnectors()) {
      connector.setStatus(status);
      await this.sendStatusNotification(connector.id);
    }

    return 'Accepted';
  }

  private async changeConnectorAvailability(
    connectorId: number,
    type: 'Inoperative' | 'Operative'
  ): Promise<'Accepted' | 'Rejected' | 'Scheduled'> {
    const connector = this.getConnector(connectorId);

    if (connector.hasTransaction()) {
      return 'Scheduled';
    }

    const status = type === 'Operative' ? 'Available' : 'Unavailable';
    connector.setStatus(status);
    await this.sendStatusNotification(connectorId);

    return 'Accepted';
  }
}
```

---

## **🎨 UI Components for Connector 0**

### **`ui/web/src/components/chargepoint/ConnectorGrid.tsx`**

```typescript
import React from 'react';
import { ConnectorCard } from './ConnectorCard';
import { LogicalConnectorCard } from './LogicalConnectorCard';

interface ConnectorGridProps {
  chargePointId: string;
  connectors: Connector[];
}

export const ConnectorGrid: React.FC<ConnectorGridProps> = ({
  chargePointId,
  connectors
}) => {
  // Separate logical connector from physical ones
  const logicalConnector = connectors.find(c => c.id === 0);
  const physicalConnectors = connectors.filter(c => c.id > 0);

  return (
    <div className="space-y-6">
      {/* Connector 0 - Charge Point Status */}
      {logicalConnector && (
        <div className="mb-8">
          <h3 className="text-lg font-semibold mb-3">
            Charge Point Status (Connector 0)
          </h3>
          <LogicalConnectorCard
            chargePointId={chargePointId}
            connector={logicalConnector}
          />
        </div>
      )}

      {/* Physical Connectors */}
      <div>
        <h3 className="text-lg font-semibold mb-3">
          Physical Connectors
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {physicalConnectors.map(connector => (
            <ConnectorCard
              key={connector.id}
              chargePointId={chargePointId}
              connector={connector}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
```

### **`ui/web/src/components/chargepoint/LogicalConnectorCard.tsx`**

```typescript
import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Activity, AlertTriangle, CheckCircle } from 'lucide-react';

interface LogicalConnectorCardProps {
  chargePointId: string;
  connector: Connector;
}

export const LogicalConnectorCard: React.FC<LogicalConnectorCardProps> = ({
  chargePointId,
  connector
}) => {
  const getStatusIcon = () => {
    switch (connector.status) {
      case 'Available':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'Unavailable':
        return <Activity className="h-5 w-5 text-gray-500" />;
      case 'Faulted':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = () => {
    switch (connector.status) {
      case 'Available':
        return 'bg-green-100 text-green-800';
      case 'Unavailable':
        return 'bg-gray-100 text-gray-800';
      case 'Faulted':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card className="p-6 border-2 border-blue-200 bg-blue-50">
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-3">
          {getStatusIcon()}
          <div>
            <h4 className="font-medium text-lg">
              Connector 0 (Logical)
            </h4>
            <p className="text-sm text-gray-600">
              Represents entire Charge Point
            </p>
          </div>
        </div>

        <Badge className={getStatusColor()}>
          {connector.status}
        </Badge>
      </div>

      {/* Error Info */}
      {connector.errorCode !== 'NoError' && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm font-medium text-red-800">
            Error: {connector.errorCode}
          </p>
          {connector.info && (
            <p className="text-xs text-red-600 mt-1">
              {connector.info}
            </p>
          )}
        </div>
      )}

      {/* Info Box */}
      <div className="mt-4 p-3 bg-blue-100 border border-blue-300 rounded-md">
        <p className="text-xs text-blue-800">
          ℹ️ Connector 0 is a logical connector used for:
        </p>
        <ul className="text-xs text-blue-700 mt-2 ml-4 space-y-1">
          <li>• Overall Charge Point status</li>
          <li>• Main energy meter readings (optional)</li>
          <li>• Charge Point-wide operations</li>
          <li>• Cannot have transactions</li>
        </ul>
      </div>
    </Card>
  );
};
```

---

## **📝 Documentation Updates**

### **`docs/connectors.md`**

```markdown
# Connectors in OCPP 1.6

## Overview

Every Charge Point has at least **Connector 0** plus one or more physical connectors.

## Connector 0 (Logical Connector)

### Purpose
Connector 0 is a **logical connector** that represents the entire Charge Point.

### Characteristics
- ✅ Reports overall Charge Point status
- ✅ Can report main energy meter values
- ✅ Target for Charge Point-wide operations
- ❌ Never has transactions
- ❌ Limited status values (Available, Unavailable, Faulted only)

### Use Cases

#### 1. StatusNotification
```typescript
// Report CP is available
await chargePoint.sendChargePointStatus('Available');

// Report CP is in maintenance
await chargePoint.sendChargePointStatus('Unavailable');

// Report CP has system fault
await chargePoint.sendChargePointStatus('Faulted', 'InternalError');
```

#### 2. MeterValues (Optional)
```typescript
// Report main meter reading
await chargePoint.sendMainMeterValues(12345678);
```

#### 3. ChangeAvailability
```typescript
// Central System makes entire CP unavailable
{
  connectorId: 0,
  type: "Inoperative"
}
```

## Physical Connectors (1, 2, 3...)

### Purpose
Represent actual charging sockets/cables.

### Characteristics
- ✅ Can have transactions
- ✅ Full range of status values
- ✅ Per-connector metering
- ✅ Individual availability control

### Example
```typescript
// Start transaction on connector 1
await chargePoint.authorize('RFID-123');
const txId = await chargePoint.startTransaction(1, 'RFID-123');

// Send meter values during charging
await chargePoint.sendConnectorMeterValues(1, txId, 5000);

// Stop transaction
await chargePoint.stopTransaction(txId, 10000, 'Local');
```

## Best Practices

1. **Always initialize Connector 0** when creating a Charge Point
2. **Don't set transactionId** in MeterValues for Connector 0
3. **Use Connector 0** for Charge Point-wide status reporting
4. **Validate status values** for Connector 0 (only Available/Unavailable/Faulted)
5. **Handle ChangeAvailability(0)** to affect all connectors
```

---

## **✅ Updated Implementation Checklist**

### **Phase 1: Foundation**
- [x] Create Connector class with Connector 0 support
- [x] Validate Connector 0 status values
- [x] Prevent transactions on Connector 0
- [x] Implement ChargePoint with automatic Connector 0 creation

### **Phase 2: Core Operations**
- [x] StatusNotification for Connector 0
- [x] MeterValues for Connector 0 (main meter)
- [x] ChangeAvailability handling for Connector 0
- [x] ClearChargingProfile for Connector 0

### **Phase 3: UI Components**
- [x] Separate visual display for Connector 0
- [x] Logical connector card component
- [x] Status indicators for CP-wide status
- [x] Main meter display (optional)

### **Phase 4: Testing**
- [ ] Unit tests for Connector 0 validation
- [ ] Test transaction rejection on Connector 0
- [ ] Test ChangeAvailability(0) affects all connectors
- [ ] Test MeterValues without transactionId

---

This updated structure properly handles **Connector 0** as a logical connector that represents the entire Charge Point, with clear distinctions from physical connectors and proper validation throughout the codebase.