# Contributing to OCPP Charge Point Simulator

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to this project.

## 🚀 Getting Started

### Prerequisites

- Node.js 18 or higher
- pnpm 8 or higher
- Git

### Setup Development Environment

1. **Fork and clone the repository**

```bash
git clone https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator.git
cd ocpp-chargepoint-simulator
```

2. **Install dependencies**

```bash
pnpm install
```

3. **Build the project**

```bash
pnpm build
```

4. **Run tests**

```bash
pnpm test
```

## 📁 Project Structure

This is a monorepo managed with pnpm workspaces:

```
├── packages/
│   ├── core/          # Core OCPP implementation
│   └── cli/           # CLI interface
├── examples/          # Example code and usage
└── .github/           # CI/CD workflows
```

## 🔧 Development Workflow

### 1. Create a Branch

```bash
git checkout -b feature/your-feature-name
# or
git checkout -b fix/your-bug-fix
```

Branch naming conventions:
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test additions or updates

### 2. Make Your Changes

- Write clean, readable code
- Follow the existing code style
- Add tests for new features
- Update documentation as needed

### 3. Test Your Changes

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test -- --watch

# Run linting
pnpm lint

# Run type checking
pnpm typecheck

# Fix auto-fixable issues
pnpm lint:fix
pnpm format
```

### 4. Commit Your Changes

We use conventional commits. Follow this format:

```
type(scope): subject

body (optional)

footer (optional)
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions or updates
- `chore`: Build process or auxiliary tool changes

**Examples:**

```bash
git commit -m "feat(core): add support for RemoteStartTransaction"
git commit -m "fix(cli): correct scenario duration calculation"
git commit -m "docs: update installation instructions"
```

### 5. Push and Create Pull Request

```bash
git push origin feature/your-feature-name
```

Then create a Pull Request on GitHub.

## 📝 Code Style

### TypeScript

- Use TypeScript strict mode
- Prefer `const` over `let`
- Use meaningful variable names
- Add JSDoc comments for public APIs
- Avoid `any` type when possible

### Formatting

- 2 spaces indentation
- Single quotes for strings
- Semicolons required
- Trailing commas in multi-line

Run `pnpm format` to auto-format your code.

### Example

```typescript
/**
 * Send a heartbeat message to the central system
 * @returns Promise that resolves with the server's current time
 */
async sendHeartbeat(): Promise<HeartbeatResponse> {
  return await this.client.call<HeartbeatRequest, HeartbeatResponse>(
    'Heartbeat',
    {}
  );
}
```

## ✅ Testing

### Writing Tests

- Place test files next to the code they test: `MyClass.test.ts`
- Use descriptive test names
- Test both success and error cases
- Mock external dependencies

### Example Test

```typescript
import { describe, it, expect } from 'vitest';
import { Connector } from './Connector';

describe('Connector', () => {
  it('should initialize with Available status', () => {
    const connector = new Connector({ id: 1 });
    expect(connector.status).toBe(ChargePointStatus.Available);
  });

  it('should start a transaction', () => {
    const connector = new Connector({ id: 1 });
    connector.startTransaction(123, 'RFID-001', 0);
    
    expect(connector.hasTransaction).toBe(true);
    expect(connector.transaction?.id).toBe(123);
  });
});
```

## 📦 Adding a New Package

To add a new package to the monorepo:

1. Create a new directory in `packages/`
2. Create `package.json` with name `@ocpp-simulator/package-name`
3. Add `tsconfig.json` and `tsup.config.ts`
4. Update workspace configuration if needed

Example:

```bash
mkdir packages/web
cd packages/web
# Create package.json, tsconfig.json, etc.
```

## 🐛 Reporting Bugs

When reporting bugs, please include:

1. **Description** - Clear description of the bug
2. **Steps to Reproduce** - Detailed steps to reproduce the issue
3. **Expected Behavior** - What you expected to happen
4. **Actual Behavior** - What actually happened
5. **Environment** - OS, Node.js version, package versions
6. **Code Sample** - Minimal code that reproduces the issue

## 💡 Suggesting Features

Feature requests are welcome! Please include:

1. **Use Case** - Why is this feature needed?
2. **Proposed Solution** - How should it work?
3. **Alternatives** - Other solutions you've considered
4. **Examples** - Code examples if applicable

## 📜 License

By contributing, you agree that your contributions will be licensed under the MIT License.

## 🙏 Thank You!

Your contributions make this project better for everyone. Thank you for taking the time to contribute!

## ❓ Questions?

Feel free to:
- Open a [Discussion](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/discussions)
- Ask in [Issues](https://github.com/YOUR_USERNAME/ocpp-chargepoint-simulator/issues)

---

**Happy Coding! 🚀**

