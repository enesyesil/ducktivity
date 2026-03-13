# Ducktivity Electron Sprint Breakdown

## Summary

- Ducktivity ships as a single Electron desktop app built with React, TypeScript, SQLite, and typed IPC.
- Planner logic, generated content, and proposal flows are all maintained inside the Electron codebase.
- The product stays local-first by default, with provider-backed upgrades layered on top instead of required for core use.
- Releases are manual until a signed update channel exists.

## Implementation Checkpoint

The current app already includes:

- Electron main, preload, renderer, and shared workspaces
- SQLite bootstrap, migrations, repositories, and diagnostics seed/reset tools
- Implemented `Home`, `Tasks`, `Focus Areas`, `Pomodoro`, `Journal`, `Docs`, and `MyDuck` routes
- Deterministic recommendations and generator logic
- In-process MyDuck proposal drafting, apply, and dismiss flows
- Playwright E2E and visual coverage
- Packaging resources plus signing and notarization plumbing for packaged builds

Validation target for the current checkpoint:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
pnpm test:visual
pnpm dist --dir
```

## Shared Interfaces

- Shared domain types: `AppSection`, `FocusAreaStatus`, `FocusRole`, `TaskPriority`, `PomodoroState`, `DocumentKind`, `JournalKind`, `ProviderType`, `MyDuckMessageRole`, and `MyDuckProposalKind`
- Core entities: `FocusArea`, `TaskItem`, `PomodoroSession`, `JournalEntry`, `DocumentPage`, `ProviderConfig`, and `MyDuckMessage`
- Secure renderer bridge: `home`, `tasks`, `focusAreas`, `pomodoro`, `journal`, `docs`, `providers`, `myduck`, and `app`
- Main-process services: repositories, `LocalInsightsService`, `KnowledgeGeneratorService`, `PomodoroRuntimeService`, `ProviderValidationService`, `MyDuckService`, and `SecretStore`

## Current Roadmap

### Sprint 1: Interface Polish

Goal: keep every section visually aligned and low-noise.

1. Tighten `Home`, `Docs`, `Journal`, and `MyDuck` spacing so they match the calmer `Tasks` treatment.
2. Normalize segmented controls, pills, buttons, and modal footers across sections.
3. Improve narrow-width behavior for the main planner surfaces.
4. Refresh visual baselines after each UI pass.

### Sprint 2: Workflow Reliability

Goal: make the core planning flows harder to break and easier to verify.

1. Expand unit coverage for cross-section sorting, filtering, generator inputs, and relation linking.
2. Add more end-to-end flows for task editing, pomodoro recovery, generated docs, and MyDuck proposal application.
3. Audit preload contracts and error states so renderer failures stay recoverable.
4. Keep diagnostics, seed data, and relaunch checks working in packaged builds.

### Sprint 3: Packaging And Security Hardening

Goal: keep the Electron release path trustworthy and easy to ship.

1. Maintain signing and notarization docs alongside the Electron build configuration.
2. Keep CI security checks green for typecheck, dependency audit, secret scanning, and CodeQL.
3. Audit packaged-build behavior for local-only mode, provider secrets, and disabled auto-update paths.
4. Verify that a clean clone can build, test, and package the Electron app without extra implementation-specific tooling.

### Sprint 4: Product Depth

Goal: continue improving the planner without changing the local-first model.

1. Refine recommendation quality and empty-state guidance.
2. Expand generator coverage for more useful daily and weekly summaries.
3. Improve MyDuck prompt presets, transcript review, and proposal clarity.
4. Continue tightening performance and startup behavior on seeded data sets.

## Assumptions

- The Electron app is the only product implementation maintained in this repository.
- Local-first behavior remains the default; provider-backed features are optional upgrades.
- All planner mutations still require explicit user action, including MyDuck proposals.
- Packaged builds stay on manual release flow until a signed updater path exists.
