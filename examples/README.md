# Examples

This directory contains example code demonstrating various use cases of the OCPP Charge Point Simulator.

## Prerequisites

Before running the examples, you need an OCPP Central System running. You can use one of these:

- [SteVe](https://github.com/steve-community/steve) - Open source OCPP server
- [OCPP-Mock-Server](https://github.com/citrineos/citrineos-core) - Mock server for testing
- Your own OCPP server

## Running Examples

### 1. Build the packages

```bash
# From the root directory
pnpm install
pnpm build
```

### 2. Run an example

```bash
# From the root directory
node examples/basic-usage.js

# Or with tsx (TypeScript)
npx tsx examples/basic-usage.ts
```

## Available Examples

### Basic Usage (`basic-usage.ts`)

Demonstrates the fundamentals:
- Creating a charge point
- Connecting to an OCPP server
- Sending BootNotification
- Basic event handling

```bash
npx tsx examples/basic-usage.ts
```

### Charging Session (`charging-session.ts`)

Complete charging workflow:
- Authorization
- Starting a transaction
- Simulating charging with meter values
- Stopping a transaction

```bash
npx tsx examples/charging-session.ts
```

### Custom Scenario (`custom-scenario.ts`)

Creating and running custom scenarios:
- Building scenario steps
- Multiple charging sessions
- Using different connectors

```bash
npx tsx examples/custom-scenario.ts
```

### Multiple Connectors (`multiple-connectors.ts`)

Managing multiple simultaneous charging sessions:
- Starting transactions on multiple connectors
- Parallel charging simulation
- Connector state management

```bash
npx tsx examples/multiple-connectors.ts
```

### Remote Start/Stop Session (`remote-start-session.ts`)

**New!** Simulates a physical charging station display with remote operations:
- Vehicle connection simulation (Preparing status)
- Waiting for server-initiated RemoteStartTransaction
- Real-time charging display simulation
- Server-controlled RemoteStopTransaction
- Physical display UI simulation

This example demonstrates a real-world scenario where:
1. A driver plugs in their vehicle at the charging station
2. The central system (server) authorizes and starts charging remotely
3. The charging station displays real-time charging progress
4. The central system stops charging when complete or requested

```bash
npx tsx examples/remote-start-session.ts
```

**Usage with OCPP Server:**

1. Start the example - it will connect and send "vehicle connected" status
2. From your OCPP central system, send a `RemoteStartTransaction` command to start charging
3. The simulator will display charging progress with meter values
4. From your OCPP central system, send a `RemoteStopTransaction` command to stop charging
5. The simulator will complete the session and disconnect

**Example RemoteStartTransaction payload:**
```json
{
  "connectorId": 1,
  "idTag": "REMOTE-USER-001"
}
```

**Example RemoteStopTransaction payload:**
```json
{
  "transactionId": <transaction_id_from_start>
}
```

## Configuration

All examples connect to `ws://localhost:9000` by default. To use a different server, modify the `url` in the connection options:

```typescript
{
  url: 'ws://your-server:port',
  chargePointId: 'CP001',
}
```

## Common Patterns

### Error Handling

```typescript
try {
  await chargePoint.connect();
  await chargePoint.boot();
} catch (error) {
  logger.error({ error }, 'Operation failed');
  chargePoint.disconnect();
}
```

### Event Listeners

```typescript
chargePoint.on('connected', () => {
  console.log('Connected!');
});

chargePoint.on('error', (error) => {
  console.error('Error:', error);
});
```

### Graceful Shutdown

```typescript
process.on('SIGINT', () => {
  chargePoint.disconnect();
  process.exit(0);
});
```

## Troubleshooting

### Connection Issues

- Verify the OCPP server is running
- Check the URL is correct (must start with `ws://` or `wss://`)
- Ensure the charge point ID is allowed on the server

### Authorization Failures

- Check if the ID tag is registered on the server
- Verify authorization cache settings

### Transaction Errors

- Ensure connector is in Available status
- Verify meter values are increasing

## Next Steps

After running these examples:

1. Explore the [Core API Documentation](../packages/core/README.md)
2. Try the [CLI tool](../packages/cli/README.md)
3. Create your own custom scenarios
4. Integrate into your test suite

## Need Help?

- Check the [main README](../README.md)
- Open an issue on GitHub
- Join our discussions

