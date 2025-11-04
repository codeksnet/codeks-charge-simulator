# OCPP Charge Point Simulator

[![CI](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A production-ready OCPP 1.6-JSON charge point simulator built with TypeScript. Perfect for testing OCPP central systems, developing EV charging applications, and learning the OCPP protocol.

## ✨ Features

- **🔌 Full OCPP 1.6-J Support** - Complete implementation of OCPP 1.6-JSON specification
- **🎯 Type-Safe** - Built with TypeScript in strict mode for maximum reliability
- **🚀 Developer-Friendly** - Clean API, excellent documentation, and easy integration
- **🎭 Scenario-Based Testing** - Pre-built scenarios for common charging workflows
- **⚡ Multiple Connectors** - Support for multi-connector charge points
- **🔄 Auto-Reconnect** - Robust WebSocket connection with automatic reconnection
- **📊 Configuration Management** - Full OCPP configuration key support
- **🎨 CLI & Programmatic API** - Use as a CLI tool or integrate into your application
- **👁️ Real-Time Event Monitoring** - Live connector status updates and transaction tracking in CLI
- **🧪 Well-Tested** - Comprehensive test coverage
- **📦 Monorepo Architecture** - Easy to extend with new packages (web UI, etc.)

## 🏗️ Architecture

This is a monorepo containing multiple packages:

```
packages/
├── core/       # Core OCPP 1.6 implementation (can be used in any Node.js app)
└── cli/        # Command-line interface
```

**Future packages** (easy to add):
- `web/` - Web-based UI for controlling simulators
- `server/` - REST API for simulator management
- `schemas/` - JSON schemas and TypeScript types

## 📦 Installation

### CLI (Recommended for quick testing)

```bash
# Using npx (no installation required)
npx @ocpp-simulator/cli run -u ws://localhost:9000 -i CP001

# Or install globally
pnpm add -g @ocpp-simulator/cli
ocpp-simulator run -u ws://localhost:9000 -i CP001
```

### Programmatic Use

```bash
pnpm add @ocpp-simulator/core
```

## 🚀 Quick Start

### Using the CLI

#### Interactive Mode

```bash
npx @ocpp-simulator/cli interactive
```

This will prompt you for all necessary configuration.

#### Run a Simulator

```bash
ocpp-simulator run \
  --url ws://localhost:9000 \
  --id CP001 \
  --vendor MyCompany \
  --model FastCharger-X1 \
  --connectors 2
```

#### Run a Scenario

```bash
ocpp-simulator scenario \
  --url ws://localhost:9000 \
  --id CP001 \
  --scenario basic
```

#### Real-Time Monitoring

When running the CLI, you'll see live updates of connector status changes:

```
🔌 Connector 0 (Charge Point) → Available
🔌 Connector 1 → Available
⚡ Connector 1 → Transaction Started (ID: 123, Tag: USER001)
🔌 Connector 1 → Preparing
🔌 Connector 1 → Charging
📊 Connector 1 → Meter Value: 1250 Wh (Transaction: 123)
🔌 Connector 1 → Finishing
⏹ Connector 1 → Transaction Stopped (ID: 123, Meter: 2500 Wh)
```

See the [Connector Events Guide](./CONNECTOR_EVENTS.md) for more details.

### Programmatic API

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

// Listen to connector events (optional)
chargePoint.on('connectorStatusChanged', (event) => {
  console.log(`Connector ${event.connectorId}: ${event.oldStatus} → ${event.newStatus}`);
});

// Connect and boot
await chargePoint.connect();
await chargePoint.boot();

// Start a charging session
await chargePoint.authorize('RFID-12345');
const txId = await chargePoint.startTransaction(1, 'RFID-12345');

// Simulate charging...
const connector = chargePoint.getConnector(1);
connector.updateMeterValue(1000); // 1000 Wh

await chargePoint.sendMeterValues(1, txId);

// Stop transaction
await chargePoint.stopTransaction(1);

chargePoint.disconnect();
```

## 📚 Documentation

- [Core Package Documentation](./packages/core/README.md)
- [CLI Documentation](./packages/cli/README.md)
- [Connector Events Guide](./CONNECTOR_EVENTS.md) - Real-time status monitoring
- [Examples](./examples/)

## 🛠️ Development

### Prerequisites

- Node.js 18+
- pnpm 8+

### Setup

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator.git
cd ocpp-chargepoint-simulator

# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Lint
pnpm lint

# Type check
pnpm typecheck
```

### Development Workflow

```bash
# Watch mode (rebuilds on file changes)
pnpm dev

# Run tests with UI
pnpm test:ui

# Run tests with coverage
pnpm test:coverage

# Format code
pnpm format
```

### Project Structure

```
.
├── packages/
│   ├── core/                 # Core OCPP implementation
│   │   ├── src/
│   │   │   ├── client/       # WebSocket & OCPP client
│   │   │   ├── chargepoint/  # Charge point logic
│   │   │   ├── protocol/     # OCPP types & validation
│   │   │   ├── simulator/    # Scenario runner
│   │   │   └── utils/        # Utilities
│   │   └── package.json
│   └── cli/                  # CLI package
│       ├── src/
│       │   ├── commands/     # CLI commands
│       │   └── cli.ts        # CLI entry point
│       └── package.json
├── examples/                 # Example code
├── .github/                  # GitHub Actions workflows
├── package.json             # Root package.json
├── pnpm-workspace.yaml      # Workspace configuration
└── tsconfig.json            # TypeScript configuration
```

## 🧪 Testing

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test -- --watch

# Run tests with coverage
pnpm test:coverage

# Run tests with UI
pnpm test:ui
```

## 📋 Roadmap

- [x] Core OCPP 1.6-J implementation
- [x] CLI interface
- [x] Scenario system
- [x] Multiple connector support
- [x] Configuration management
- [ ] JSON Schema validation (schemas to be added)
- [ ] All OCPP 1.6 operations
- [ ] Smart Charging Profile support
- [ ] Firmware update simulation
- [ ] Web UI package
- [ ] REST API package
- [ ] Docker support
- [ ] OCPP 2.0.1 support

## 🤝 Contributing

Contributions are welcome! Please read our [Contributing Guide](./CONTRIBUTING.md) for details.

### Development Guidelines

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests and linting (`pnpm test && pnpm lint`)
5. Commit your changes (`git commit -m 'feat: add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## 📝 License

MIT © [Your Name]

## 🙏 Acknowledgments

- Built according to [OCPP 1.6 Specification](https://www.openchargealliance.org/)
- Inspired by the need for better OCPP testing tools

## 📞 Support

- 📫 Issues: [GitHub Issues](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/issues)
- 💬 Discussions: [GitHub Discussions](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/discussions)

---

**Note**: This is a simulator for development and testing purposes. For production charge point software, please ensure compliance with all relevant safety and certification requirements.

