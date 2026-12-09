# Copilot Instructions

## Purpose

Intended audience: AI agents and developers. Provides context to allow agents to contribute more effectively. This is intended to supplement the [readme](../README.md), not replace it. Where the two conflict, this document takes precedence for agent behaviour.

## Project Overview

Codotchi is a Tamagotchi-style virtual pet that lives in your tools: a VS Code
extension, a JetBrains plugin, and plugins for OpenCode, Claude Code and Claude
Desktop. A Capacitor phone app is planned in
[`developer_notes/MOBILE_PLAN.md`](../developer_notes/MOBILE_PLAN.md).

- **Shared core** (`packages/core/src/`) — game engine, integrity, command
  router and state view. `scripts/sync-core.mjs` copies it into each host;
  never edit the `// GENERATED` copies.
- **Webview** (`vscode/media/`) — plain HTML/CSS/JS, the single UI source; the
  PyCharm build copies it.
- **PyCharm** has its own Kotlin engine, mirrored by hand (`ide-parity` skill).

Start with [`CONTEXT.md`](../CONTEXT.md) at the repo root; every folder has
one. The shared-base rule is in
[`.claude/skills/shared-base/SKILL.md`](../.claude/skills/shared-base/SKILL.md).

## Architecture Decision

The architecture decision records live in
[`developer_notes/adr/`](../developer_notes/adr/), starting with
[`2026-03-11-architecture.md`](../developer_notes/adr/2026-03-11-architecture.md).

## Validation Workflow

For tooling, validation workflow, and definition of done, see [agents.md](./agents.md).

## Testing

- `npm test` in `vscode/` (Node test runner, unit and integration tests under `tests/`).
- `./gradlew unitTest` in `pycharm/`.
- `npm test` in each plugin folder.
- `node scripts/sync-core.mjs --check` must pass (CI runs it).

## Design Patterns: Encourage and Discourage

### Patterns to Encourage

- Pure Functions: Favour pure, stateless functions for core logic. This improves testability, predictability, and ease of refactoring.
- Separation of Concerns: Keep data loading, business logic, and output generation in separate modules/functions.
- Configuration-Driven Design: Use configuration and schemas to control behaviour rather than hardcoding logic.
- Dependency Injection: Pass dependencies (e.g. data sources, config) explicitly to functions/classes to improve modularity and testability.
- Clear Interfaces: Define and document clear interfaces for modules and functions, especially those expected to be extended.
- Fail Fast: Validate inputs early and fail with clear, actionable error messages.

### Patterns to Discourage

- Tight Coupling: Avoid code that tightly couples modules or relies on global state, as this makes testing and extension difficult.
- Hidden Side Effects: Avoid functions that modify global state or have side effects not obvious from their signature.
- Hardcoding: Do not hardcode business rules, file paths, or logic — use configuration and schemas instead.
- Over-Mocking in Tests: Avoid excessive mocking in unit tests; prefer refactoring code to make it more testable.
- Monolithic Functions: Break up large, monolithic functions into smaller, focused units.
