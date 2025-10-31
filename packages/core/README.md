# @ocpp-simulator/core

Core OCPP 1.6 client implementation for the OCPP Charge Point Simulator.

## Features

- ✅ Full OCPP 1.6-JSON support
- ✅ WebSocket communication with auto-reconnect
- ✅ Multiple connector support
- ✅ Configuration management
- ✅ Scenario-based simulation
- ✅ Type-safe TypeScript API
- ✅ Event-driven architecture

## Installation

```bash
pnpm add @ocpp-simulator/core
```

## Quick Start

```typescript
import { ChargePoint, createLogger } from '@ocpp-simulator/core';

const logger = createLogger({ level: 'info', pretty: true });

const chargePoint = new ChargePoint(
  {
    chargePointId: 'CP001',
    chargePointVendor: 'MyCompany',
    chargePointModel: 'FastCharger-X1',
    numberOfConnectors: 2,
  },
  {
    url: 'ws://localhost:9000',
    chargePointId: 'CP001',
  },
  logger
);

// Connect and boot
await chargePoint.connect();
await chargePoint.boot();

// Start a charging session
await chargePoint.authorize('RFID-12345');
const txId = await chargePoint.startTransaction(1, 'RFID-12345');

// Simulate charging...

// Stop transaction
await chargePoint.stopTransaction(1);
```

## Architecture

- **Client Layer**: WebSocket connection and OCPP message handling
- **Charge Point Logic**: Connector management, transactions, configuration
- **Protocol Layer**: Message types, validation, and schemas
- **Simulator**: Scenario runner for automated testing

## License

MIT

