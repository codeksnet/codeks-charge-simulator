# @ocpp-simulator/cli

Command-line interface for the OCPP 1.6 Charge Point Simulator.

## Installation

```bash
# Global installation
pnpm install -g @ocpp-simulator/cli

# Or use with npx
npx @ocpp-simulator/cli --help
```

## Usage

### Run Simulator

Start a charge point simulator and keep it running:

```bash
ocpp-simulator run \
  --url ws://localhost:9000 \
  --id CP001 \
  --vendor MyCompany \
  --model FastCharger-X1 \
  --connectors 2
```

### Run Scenario

Execute a predefined scenario:

```bash
ocpp-simulator scenario \
  --url ws://localhost:9000 \
  --id CP001 \
  --scenario basic
```

Available scenarios:
- `basic`: Basic charging session (configurable duration)
- `quick`: Quick connection test

### Interactive Mode

Run the CLI in interactive mode with prompts:

```bash
ocpp-simulator interactive
# or
ocpp-simulator i
```

## Options

### Common Options

- `-u, --url <url>`: OCPP server URL (required)
- `-i, --id <chargePointId>`: Charge point ID (required)
- `-v, --vendor <vendor>`: Charge point vendor (default: "MyCompany")
- `-m, --model <model>`: Charge point model (default: "FastCharger-X1")
- `-c, --connectors <number>`: Number of connectors (default: 2)
- `-d, --debug`: Enable debug logging
- `--pretty`: Pretty print logs

### Scenario Options

- `-s, --scenario <name>`: Scenario name (default: "basic")

## Examples

```bash
# Basic usage
ocpp-simulator run -u ws://localhost:9000 -i CP001

# With debug logging
ocpp-simulator run -u ws://localhost:9000 -i CP001 --debug --pretty

# Run a quick test scenario
ocpp-simulator scenario -u ws://localhost:9000 -i CP001 -s quick

# Interactive mode
ocpp-simulator interactive
```

## License

MIT

