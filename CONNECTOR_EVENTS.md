# Connector Event Triggers

## Overview

The interactive command line now displays real-time triggers when connector status changes occur, including important statuses like `PREPARING`, `CHARGING`, `FINISHING`, etc.

## What's Changed

### Core Package (`@ocpp-simulator/core`)

#### 1. `ChargePoint.ts`
- **Enhanced Event Emission**: The `ChargePoint` class now emits connector-related events that bubble up from individual connectors:
  - `connectorStatusChanged` - Emitted when a connector's status changes
  - `transactionStarted` - Emitted when a transaction begins
  - `transactionStopped` - Emitted when a transaction ends
  - `meterValueUpdated` - Emitted when meter values are updated

#### 2. `ScenarioRunner.ts`
- **Added `initialize()` method**: Creates the ChargePoint instance without connecting, allowing event listeners to be set up before running scenarios
- **Added `getChargePoint()` method**: Returns the current ChargePoint instance for external access

### CLI Package (`@ocpp-simulator/cli`)

#### 1. `run.ts`
- **Added Status Color Mapping**: Visual color coding for different connector statuses:
  - `Available` - Green
  - `Preparing` - Yellow
  - `Charging` - Cyan
  - `Finishing` - Blue
  - `Faulted` - Red
  - `Unavailable` - Gray
  - `SuspendedEVSE/SuspendedEV` - Magenta
  - `Reserved` - Yellow

- **Added Event Listeners**: The simulator now displays real-time notifications for:
  - Connector status changes with visual indicators (🔌)
  - Transaction starts (⚡)
  - Transaction stops (⏹)
  - Meter value updates (📊)

#### 2. `scenario.ts`
- **Added `setupChargePointListeners()` function**: Shared function to setup event listeners
- **Added `getStatusColor()` function**: Color mapping for status display
- **Enhanced scenario execution**: Event listeners are now initialized before running scenarios

## Usage Example

### Running the Simulator

```bash
pnpm cli run --url ws://your-server/ocpp/ --id CP001
```

When a connector status changes, you'll see output like:

```
🔌 Connector 1 → Available
⚡ Connector 1 → Transaction Started (ID: 123, Tag: USER001)
🔌 Connector 1 → Preparing
🔌 Connector 1 → Charging
📊 Connector 1 → Meter Value: 1250 Wh (Transaction: 123)
🔌 Connector 1 → Finishing
⏹ Connector 1 → Transaction Stopped (ID: 123, Meter: 2500 Wh)
🔌 Connector 1 → Available
```

### Running a Scenario

```bash
pnpm cli scenario --scenario basic --url ws://your-server/ocpp/ --id CP001
```

The scenario runner will display the same real-time connector events as they occur.

## Connector 0 (Logical Connector)

The Charge Point has a special "Connector 0" which represents the entire charge point. Status changes to Connector 0 are also displayed:

```
🔌 Connector 0 (Charge Point) → Available
```

Note: Connector 0 can only have the following statuses:
- `Available`
- `Unavailable`
- `Faulted`

## Event Details

### connectorStatusChanged
Triggered when a connector changes status (e.g., Available → Preparing → Charging)

**Event Data:**
- `connectorId`: Connector identifier (0 for charge point, 1+ for physical connectors)
- `oldStatus`: Previous status
- `newStatus`: New status
- `errorCode`: Error code (typically "NoError")

### transactionStarted
Triggered when a charging transaction begins

**Event Data:**
- `connectorId`: Connector identifier
- `transactionId`: Transaction identifier
- `idTag`: RFID tag or user identifier

### transactionStopped
Triggered when a charging transaction ends

**Event Data:**
- `connectorId`: Connector identifier
- `transactionId`: Transaction identifier
- `meterStop`: Final meter reading in Wh

### meterValueUpdated
Triggered when meter values are updated during charging

**Event Data:**
- `connectorId`: Connector identifier
- `transactionId`: Transaction identifier
- `meterValue`: Current meter reading in Wh

## Benefits

1. **Real-time Visibility**: See exactly what's happening with each connector as events occur
2. **Debugging**: Easier to debug charging scenarios and identify issues
3. **Visual Clarity**: Color-coded status indicators make it easy to understand connector states at a glance
4. **Comprehensive Tracking**: Track the full lifecycle of charging sessions from start to finish

