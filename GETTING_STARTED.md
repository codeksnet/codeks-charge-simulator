# Getting Started

This guide will help you get up and running with the OCPP Charge Point Simulator in minutes.

## Prerequisites

Make sure you have the following installed:

- **Node.js** 18 or higher ([Download](https://nodejs.org/))
- **pnpm** 8 or higher ([Install](https://pnpm.io/installation))

```bash
# Check your versions
node --version  # Should be v18.0.0 or higher
pnpm --version  # Should be 8.0.0 or higher
```

## Quick Start

### Option 1: Using the CLI (Fastest)

No installation required! Use `npx` to run the simulator:

```bash
npx @ocpp-simulator/cli interactive
```

This will prompt you for configuration and start the simulator.

### Option 2: Clone and Build

Perfect if you want to contribute or customize:

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator.git
cd ocpp-chargepoint-simulator

# 2. Install dependencies
pnpm install

# 3. Build all packages
pnpm build

# 4. Run the CLI
cd packages/cli
pnpm start run -u ws://localhost:9000 -i CP001
```

## Your First Simulation

### Step 1: Start an OCPP Server

You need an OCPP Central System to connect to. For testing, you can use:

**Option A: SteVe (Recommended)**
```bash
# Using Docker
docker run -p 8080:8080 -p 8443:8443 -p 9000:9000 \
  steveio/steve:latest
```

Access SteVe at http://localhost:8080/steve

**Option B: Simple Mock Server**
```typescript
// Create a simple mock server (mock-server.ts)
import WebSocket from 'ws';

const wss = new WebSocket.Server({ port: 9000 });

wss.on('connection', (ws) => {
  console.log('Client connected');
  
  ws.on('message', (data) => {
    const message = JSON.parse(data.toString());
    console.log('Received:', message);
    
    // Echo back a CALLRESULT
    if (message[0] === 2) { // CALL
      const response = [3, message[1], { status: 'Accepted', currentTime: new Date().toISOString(), interval: 300 }];
      ws.send(JSON.stringify(response));
    }
  });
});

console.log('OCPP mock server listening on ws://localhost:9000');
```

Run it: `npx tsx mock-server.ts`

### Step 2: Run the Simulator

```bash
# Interactive mode (easiest)
npx @ocpp-simulator/cli interactive

# Or command mode
npx @ocpp-simulator/cli run \
  --url ws://localhost:9000 \
  --id CP001 \
  --vendor MyCompany \
  --model FastCharger-X1
```

### Step 3: Run a Test Scenario

```bash
# Quick 5-second test
npx @ocpp-simulator/cli scenario \
  --url ws://localhost:9000 \
  --id CP001 \
  --scenario quick

# Basic charging session (1 minute)
npx @ocpp-simulator/cli scenario \
  --url ws://localhost:9000 \
  --id CP001 \
  --scenario basic
```

## Using Programmatically

### Install the Core Package

```bash
pnpm add @ocpp-simulator/core
```

### Simple Example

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

console.log('✓ Charge point is running!');
```

More examples in the [`examples/`](./examples) directory.

## Development Setup

If you want to contribute or develop:

```bash
# 1. Install dependencies
pnpm install

# 2. Build packages
pnpm build

# 3. Run in watch mode (auto-rebuild on changes)
pnpm dev

# 4. Run tests
pnpm test

# 5. Lint code
pnpm lint
```

## Project Structure

```
.
├── packages/
│   ├── core/           # Core OCPP library
│   └── cli/            # CLI tool
├── examples/           # Example code
├── .github/            # CI/CD workflows
└── docs/               # Documentation
```

## Common Issues

### Port Already in Use

If port 9000 is already in use, change the port:

```bash
--url ws://localhost:9001
```

### Connection Refused

Make sure your OCPP server is running and accessible.

### Authorization Failed

Check if the ID tag is registered on your OCPP server.

## Next Steps

- 📚 Read the [README](./README.md) for detailed features
- 💡 Check out [Examples](./examples/README.md) for more use cases
- 🔧 Explore the [Core API](./packages/core/README.md)
- 🎨 Try the [CLI Commands](./packages/cli/README.md)
- 🤝 Learn how to [Contribute](./CONTRIBUTING.md)

## Getting Help

- 📖 [Documentation](./README.md)
- 🐛 [Report Issues](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/issues)
- 💬 [Discussions](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/discussions)

## Quick Commands Reference

```bash
# Run simulator
ocpp-simulator run -u ws://localhost:9000 -i CP001

# Run scenario
ocpp-simulator scenario -u ws://localhost:9000 -i CP001 -s basic

# Interactive mode
ocpp-simulator interactive

# Get help
ocpp-simulator --help
ocpp-simulator run --help
```

---

**Ready to simulate? 🚀**

Start with the interactive mode to get familiar:

```bash
npx @ocpp-simulator/cli interactive
```

