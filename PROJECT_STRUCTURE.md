# Project Structure

This document provides an overview of the monorepo structure and organization.

## 📁 Directory Tree

```
codeks-charge-simulator/
│
├── 📦 packages/                    # Monorepo packages
│   │
│   ├── 🎯 core/                   # Core OCPP implementation
│   │   ├── src/
│   │   │   ├── client/            # WebSocket & OCPP client
│   │   │   │   ├── OcppClient.ts
│   │   │   │   └── WebSocketConnection.ts
│   │   │   │
│   │   │   ├── chargepoint/       # Charge point logic
│   │   │   │   ├── ChargePoint.ts
│   │   │   │   ├── Connector.ts
│   │   │   │   └── Configuration.ts
│   │   │   │
│   │   │   ├── protocol/          # OCPP protocol types
│   │   │   │   ├── types.ts
│   │   │   │   └── validator.ts
│   │   │   │
│   │   │   ├── simulator/         # Scenario system
│   │   │   │   ├── Scenario.ts
│   │   │   │   └── ScenarioRunner.ts
│   │   │   │
│   │   │   ├── utils/             # Utilities
│   │   │   │   ├── logger.ts
│   │   │   │   └── idGenerator.ts
│   │   │   │
│   │   │   └── index.ts           # Public exports
│   │   │
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsup.config.ts
│   │   └── README.md
│   │
│   └── 💻 cli/                    # CLI interface
│       ├── src/
│       │   ├── commands/          # CLI commands
│       │   │   ├── run.ts
│       │   │   ├── scenario.ts
│       │   │   └── interactive.ts
│       │   │
│       │   ├── cli.ts             # CLI entry point
│       │   └── index.ts
│       │
│       ├── package.json
│       ├── tsconfig.json
│       ├── tsup.config.ts
│       └── README.md
│
├── 📚 examples/                    # Example code
│   ├── basic-usage.ts
│   ├── charging-session.ts
│   ├── custom-scenario.ts
│   ├── multiple-connectors.ts
│   ├── package.json
│   └── README.md
│
├── ⚙️ .github/                     # GitHub configuration
│   ├── workflows/
│   │   ├── ci.yml                 # CI pipeline
│   │   └── release.yml            # Release automation
│   │
│   └── dependabot.yml             # Dependency updates
│
├── 🎨 .vscode/                     # VS Code settings
│   ├── settings.json
│   └── extensions.json
│
├── 🔧 Configuration Files
│   ├── package.json               # Root package.json
│   ├── pnpm-workspace.yaml        # Workspace definition
│   ├── tsconfig.json              # TypeScript config
│   ├── vitest.config.ts           # Test configuration
│   ├── .eslintrc.cjs              # ESLint rules
│   ├── .prettierrc.json           # Prettier config
│   ├── .gitignore
│   ├── .editorconfig
│   ├── .nvmrc                     # Node version
│   └── .node-version
│
├── 📖 Documentation
│   ├── README.md                  # Main readme
│   ├── GETTING_STARTED.md         # Quick start guide
│   ├── CONTRIBUTING.md            # Contribution guidelines
│   ├── LICENSE                    # MIT license
│   └── PROJECT_STRUCTURE.md       # This file
│
└── 📋 plan.md                      # Original project plan
```

## 🏗️ Architecture Layers

### Layer 1: Protocol & Communication
- **WebSocket Connection**: Manages connection lifecycle, reconnection, heartbeat
- **OCPP Client**: Handles OCPP message formatting (CALL, CALLRESULT, CALLERROR)
- **Message Validator**: JSON schema validation (to be implemented)

### Layer 2: Business Logic
- **ChargePoint**: Main charge point implementation with OCPP operations
- **Connector**: Individual connector management and state
- **Configuration**: OCPP configuration keys management

### Layer 3: Simulation
- **Scenario**: Scenario definitions and pre-built scenarios
- **ScenarioRunner**: Executes scenarios step-by-step

### Layer 4: Interfaces
- **CLI**: Command-line interface for quick testing
- **Programmatic API**: TypeScript API for integration
- **(Future) Web UI**: Web-based control panel
- **(Future) REST API**: HTTP API for remote control

## 📦 Package Dependencies

```
@ocpp-simulator/cli
    └── @ocpp-simulator/core
            ├── ws (WebSocket client)
            ├── ajv (JSON validation)
            ├── pino (Logging)
            └── Node.js built-ins
```

## 🔄 Data Flow

```
CLI/API Input
    ↓
ChargePoint
    ↓
OcppClient
    ↓
WebSocketConnection
    ↓
[OCPP Server]
    ↓
Response Handler
    ↓
Business Logic
    ↓
State Update
```

## 🚀 Extension Points

### Adding New Packages

To add a new package (e.g., `web` or `api`):

1. Create `packages/new-package/`
2. Add `package.json` with name `@ocpp-simulator/new-package`
3. Add TypeScript configuration
4. Update workspace if needed
5. Build system will automatically include it

### Adding New OCPP Operations

1. Add types to `packages/core/src/protocol/types.ts`
2. Implement in `packages/core/src/chargepoint/ChargePoint.ts`
3. Add tests
4. Update documentation

### Adding New Scenarios

1. Create scenario in `packages/core/src/simulator/Scenario.ts`
2. Or define programmatically using `Scenario` class
3. Run with `ScenarioRunner`

## 🧪 Testing Strategy

```
Unit Tests → Integration Tests → E2E Tests
     ↓              ↓                ↓
  Individual    Message Flow    Full Scenarios
  Components    & Protocol      with Mock Server
```

## 📊 Build Output

After running `pnpm build`:

```
packages/
├── core/
│   └── dist/
│       ├── index.js           # ESM bundle
│       ├── index.d.ts         # Type definitions
│       └── *.js.map           # Source maps
│
└── cli/
    └── dist/
        ├── cli.js             # CLI executable
        ├── index.js
        └── *.d.ts
```

## 🎯 Future Structure

Planned additions:

```
packages/
├── core/          ✅ Implemented
├── cli/           ✅ Implemented
├── web/           🔜 Web UI (React/Vue)
├── api/           🔜 REST API (Express/Fastify)
├── schemas/       🔜 OCPP JSON schemas
└── types/         🔜 Shared TypeScript types
```

## 📝 File Naming Conventions

- **Components**: PascalCase (`ChargePoint.ts`)
- **Utilities**: camelCase (`logger.ts`)
- **Tests**: Same name + `.test.ts` (`ChargePoint.test.ts`)
- **Config files**: kebab-case (`.eslintrc.cjs`)

## 🔍 Quick Navigation

| Want to...                  | Look in...                              |
|-----------------------------|------------------------------------------|
| Understand OCPP types       | `packages/core/src/protocol/types.ts`   |
| See charge point logic      | `packages/core/src/chargepoint/`        |
| Add a CLI command           | `packages/cli/src/commands/`            |
| Run examples                | `examples/`                             |
| Modify CI/CD                | `.github/workflows/`                    |
| Change build config         | `tsup.config.ts` files                  |
| Update tests                | `*.test.ts` files                       |

## 💡 Best Practices

1. **Imports**: Use `.js` extension in imports (ESM requirement)
2. **Types**: Export from `types.ts`, import where needed
3. **Logging**: Use Pino logger, never `console.log` in production code
4. **Errors**: Use descriptive error messages
5. **Tests**: Co-locate with source files
6. **Docs**: Update when adding features

---

For more information, see:
- [Main README](./README.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [Getting Started](./GETTING_STARTED.md)

