# Ducktivity Electron Release Notes

## Local Unsigned Build

Build the desktop bundle without signing:

```bash
pnpm dist --dir
```

This produces an unsigned bundle in [`release/`](../release/).

## Packaging Notes

Electron Builder reads its packaging metadata from [`package.json`](../package.json). Build resources live in [`build/`](../build/), and the notarization hook lives at [`scripts/after-sign.mjs`](../scripts/after-sign.mjs).

The current packaged target is the macOS `.app` bundle.

## macOS Signing And Notarization

The hook is intentionally conditional:

- if `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` are all present, it zips the signed app, submits it with `xcrun notarytool`, waits for completion, and staples the result
- if any of those environment variables are missing, it logs a skip message and the build stays local-only

## Required Environment Variables

- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

You also still need the usual code-signing identity configured for Electron Builder when you move beyond unsigned local builds.

## Auto-Update Status

Ducktivity does not ship an auto-update channel yet. Packaged builds stay in manual-release mode until a signed updater path is introduced.

## Build Resources

- App icon resources live in [`build/`](../build/)
- The packaged app icon is generated into `build/icon.icns`

## Validation Checklist

Run these before cutting a release:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:e2e
pnpm test:visual
pnpm dist --dir
```
