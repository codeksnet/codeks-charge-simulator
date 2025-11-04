# Implementation Summary: Connector Event Triggers in Interactive CLI

## Objective
Add real-time triggers in the interactive command line to display connector status changes, particularly important statuses like `PREPARING`, `CHARGING`, `FINISHING`, etc.

## Changes Made

### 1. Core Package - ChargePoint Event Emission

**File: `packages/core/src/chargepoint/ChargePoint.ts`**

Enhanced the `setupConnectorHandlers()` method to emit connector events that bubble up to external listeners:

```typescript
private setupConnectorHandlers(connector: Connector): void {
  connector.on('statusChanged', async (event: { ... }) => {
    // Emit to external listeners first (for CLI display, etc.)
    this.emit('connectorStatusChanged', event);
    
    // Then send to OCPP server
    await this.sendStatusNotification(...);
  });

  // Also emit transaction and meter value events
  connector.on('transactionStarted', (event) => {
    this.emit('transactionStarted', event);
  });

  connector.on('transactionStopped', (event) => {
    this.emit('transactionStopped', event);
  });

  connector.on('meterValueUpdated', (event) => {
    this.emit('meterValueUpdated', event);
  });
}
```

**New Events:**
- `connectorStatusChanged` - Emitted when any connector changes status
- `transactionStarted` - Emitted when a transaction begins
- `transactionStopped` - Emitted when a transaction ends
- `meterValueUpdated` - Emitted when meter values update

### 2. Core Package - ScenarioRunner Enhancement

**File: `packages/core/src/simulator/ScenarioRunner.ts`**

Added methods to expose the ChargePoint instance:

```typescript
/**
 * Initialize charge point (create instance without connecting)
 * Useful for setting up event listeners before running scenario
 */
initialize(): ChargePoint {
  if (!this.chargePoint) {
    this.chargePoint = new ChargePoint(...);
  }
  return this.chargePoint;
}

/**
 * Get the charge point instance
 */
getChargePoint(): ChargePoint | null {
  return this.chargePoint;
}
```

### 3. CLI Package - Run Command Event Listeners

**File: `packages/cli/src/commands/run.ts`**

Added comprehensive event listeners with color-coded visual indicators:

```typescript
// Status color mapping
function getStatusColor(status: string) {
  switch (status) {
    case 'Available': return 'green';
    case 'Preparing': return 'yellow';
    case 'Charging': return 'cyan';
    case 'Finishing': return 'blue';
    case 'Faulted': return 'red';
    // ... etc
  }
}

// Event listeners
chargePoint.on('connectorStatusChanged', (event) => {
  console.log('🔌', `Connector ${event.connectorId}`, '→', status);
});

chargePoint.on('transactionStarted', (event) => {
  console.log('⚡', `Transaction Started`, ...);
});

chargePoint.on('transactionStopped', (event) => {
  console.log('⏹', `Transaction Stopped`, ...);
});

chargePoint.on('meterValueUpdated', (event) => {
  console.log('📊', `Meter Value:`, ...);
});
```

### 4. CLI Package - Scenario Command Event Listeners

**File: `packages/cli/src/commands/scenario.ts`**

Added the same event listening infrastructure to scenario execution:

```typescript
// Initialize charge point early and setup listeners
const runner = new ScenarioRunner(config, connectionOptions, logger);
const chargePoint = runner.initialize();
setupChargePointListeners(chargePoint);

// Run scenario with listeners active
await runner.run(scenario);
```

### 5. Examples - Charging Session Enhancement

**File: `examples/charging-session.ts`**

Updated the charging session example to demonstrate event listening:

```typescript
// Setup event listeners for connector status changes
chargePoint.on('connectorStatusChanged', (event: any) => {
  logger.info(
    { connectorId, oldStatus, newStatus },
    `🔌 Connector ${event.connectorId} status changed: ${event.oldStatus} → ${event.newStatus}`
  );
});

// Similar listeners for transactions and meter values
```

## Visual Output Example

When running the interactive CLI, users now see real-time updates:

```
🔌 Connector 0 (Charge Point) → Available
🔌 Connector 1 → Available
🔌 Connector 2 → Available
⚡ Connector 1 → Transaction Started (ID: 123, Tag: USER001)
🔌 Connector 1 → Preparing
🔌 Connector 1 → Charging
📊 Connector 1 → Meter Value: 1250 Wh (Transaction: 123)
📊 Connector 1 → Meter Value: 2500 Wh (Transaction: 123)
🔌 Connector 1 → Finishing
⏹ Connector 1 → Transaction Stopped (ID: 123, Meter: 2500 Wh)
🔌 Connector 1 → Available
```

## Status Color Coding

- **Available** - Green (✓ Ready for use)
- **Preparing** - Yellow (⚠ Getting ready)
- **Charging** - Cyan (⚡ Active charging)
- **Finishing** - Blue (↻ Completing)
- **Faulted** - Red (✗ Error state)
- **Unavailable** - Gray (⊘ Not available)
- **SuspendedEVSE/SuspendedEV** - Magenta (⏸ Suspended)
- **Reserved** - Yellow (📌 Reserved)

## Special Handling for Connector 0

Connector 0 (the logical connector representing the entire charge point) receives special treatment:

1. Display shows "Connector 0 (Charge Point)" for clarity
2. Only valid statuses are: Available, Unavailable, Faulted
3. Helps users understand overall charge point state

## Testing

The implementation can be tested using:

1. **Interactive Mode:**
   ```bash
   pnpm cli interactive
   ```

2. **Run Mode:**
   ```bash
   pnpm cli run --url ws://server/ocpp/ --id CP001
   ```

3. **Scenario Mode:**
   ```bash
   pnpm cli scenario --scenario basic --url ws://server/ocpp/ --id CP001
   ```

4. **Example:**
   ```bash
   cd examples
   pnpm charging
   ```

## Benefits

1. **Real-time Visibility** - See exactly what's happening with each connector
2. **Debugging Aid** - Easier to debug charging scenarios and identify issues
3. **Visual Clarity** - Color-coded status indicators for at-a-glance understanding
4. **Complete Tracking** - Track full lifecycle of charging sessions
5. **Connector 0 Awareness** - Clear indication of charge point-wide status changes

## Files Modified

- `packages/core/src/chargepoint/ChargePoint.ts`
- `packages/core/src/simulator/ScenarioRunner.ts`
- `packages/cli/src/commands/run.ts`
- `packages/cli/src/commands/scenario.ts`
- `examples/charging-session.ts`

## Documentation Added

- `CONNECTOR_EVENTS.md` - Comprehensive guide to connector event system
- `IMPLEMENTATION_SUMMARY.md` - This file

## Build Status

Both packages have been successfully built:
- ✅ `@ocpp-simulator/core` - Built and exported new events
- ✅ `@ocpp-simulator/cli` - Built with new event listeners

All changes are backward compatible and don't break existing functionality.

