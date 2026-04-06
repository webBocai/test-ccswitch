# cc-switch

<p align="center">
  <img src="docs/screenshots/overview.svg" alt="cc-switch preview" width="100%" />
</p>

<p align="center">
  A desktop switcher for Claude and Codex API profiles, built with Vue 3, TypeScript, and Electron.
</p>

<p align="center">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows-1677ff" />
  <img alt="electron" src="https://img.shields.io/badge/Electron-41.x-0f172a" />
  <img alt="vue" src="https://img.shields.io/badge/Vue-3.x-42b883" />
  <img alt="typescript" src="https://img.shields.io/badge/TypeScript-5.x-3178c6" />
  <img alt="license" src="https://img.shields.io/badge/license-MIT-green" />
</p>

## Overview

`cc-switch` is a desktop app for managing and switching Claude and Codex API profiles.

Instead of only storing an internal app state, it writes the selected profile back to the real local client files used by Claude and Codex. This makes it useful for people who frequently switch between:

- team and personal accounts
- different proxy endpoints
- multiple API keys
- different model or advanced provider settings

## Highlights

- Manage multiple `Claude` and `Codex` profiles in one desktop app.
- Edit common fields like profile name, base URL, and API key.
- Edit provider-specific advanced config:
  - Claude as `JSON`
  - Codex as `TOML`
- Import existing local Claude and Codex config into managed profiles.
- Import only the missing provider without blocking on the other one.
- Sync changes into the real local config files used by the clients.
- Keep unrelated local settings when applying profile updates.
- Show the current API key when editing instead of clearing it.
- Support bilingual UI: `Chinese` and `English`.
- Switch language from the native Electron menu bar.
- Keep the last known-good state if a switch fails.

## Supported Local Files

### Claude

- `~/.claude/settings.json`

Updated fields include:

- `env.ANTHROPIC_AUTH_TOKEN`
- `env.ANTHROPIC_API_KEY`
- `env.ANTHROPIC_BASE_URL`

### Codex

- `~/.codex/auth.json`
- `~/.codex/config.toml`

Updated fields include:

- `OPENAI_API_KEY` in `auth.json`
- `model_provider = "custom"` in `config.toml`
- `[model_providers.custom]`
- `base_url`

## Screenshot

The repository currently ships with a vector preview at:

- `docs/screenshots/overview.svg`

If you want to replace it with a real product screenshot later, keep the same path idea and update the image reference in this README.

## Tech Stack

- `Vue 3`
- `TypeScript`
- `Electron`
- `electron-vite`
- `Ant Design Vue`
- `Tailwind CSS`
- `vue-i18n`
- `zod`

## Project Structure

```text
src/
  main/        Electron main process
  preload/     preload bridge / typed IPC
  renderer/    Vue renderer app
  shared/      shared types, schemas, constants

scripts/
  run-desktop.mjs
  package-win.mjs

docs/
  manual-verification.md
  screenshots/
```

## Quick Start

Install dependencies:

```powershell
npm install
```

Launch the desktop app:

```powershell
npm run desktop
```

This command automatically:

- builds the project
- clears `ELECTRON_RUN_AS_NODE`
- launches Electron

## Common Commands

Development:

```powershell
npm run dev
```

Build:

```powershell
npm run build
```

Typecheck:

```powershell
npm run typecheck
```

Lint:

```powershell
npm run lint
```

Test:

```powershell
npm run test
```

Full verification:

```powershell
npm run verify
```

## Windows Packaging

Build Windows `.exe` files:

```powershell
npm run package:win
```

Artifacts are generated in:

```text
release/
```

Typical outputs:

- installer: `cc-switch Setup <version>.exe`
- portable build: `cc-switch <version>.exe`
- unpacked directory: `win-unpacked/`

## Runtime Data

The app writes data under Electron `userData` inside a `cc-switch` folder.

Important files:

- `storage/profiles.json`
  - saved profile metadata
  - active profile state
  - last switch result
- `storage/secrets.vault.json`
  - encrypted API key vault
- `runtime/effective-config.json`
  - current activated snapshot
- `runtime/providers/*.json`
  - provider export metadata

## Security Notes

- API keys are not stored in plain text inside profile metadata.
- Secrets are stored with Electron `safeStorage`.
- The renderer does not write local config files directly.
- File writes and secret access stay in the Electron main process behind typed IPC.

## Manual Verification

Use the checklist in:

- [docs/manual-verification.md](docs/manual-verification.md)

This is especially useful after changing:

- switching logic
- import logic
- local file sync behavior
- language switching
- Windows packaging

## FAQ

### Does this overwrite my existing config files?

It updates the real files used by Claude and Codex, but it tries to preserve unrelated existing settings instead of blindly replacing the whole file.

### Why keep both common fields and raw JSON/TOML editors?

Because users often want a simple way to change base URL and API key, while still preserving provider-specific advanced settings such as model, permissions, features, or sandbox config.

### Where is the API key stored?

API keys are stored in a local encrypted vault backed by Electron `safeStorage`, not directly inside profile metadata.

### Can I import only Codex if Claude already exists?

Yes. The app supports provider-aware import and can import whichever provider is still missing.

### Which platform is the current build optimized for?

Right now the project is mainly oriented toward Windows desktop usage and Windows packaging.

## Roadmap Ideas

Possible next steps:

- more providers
- tray integration
- quick switching
- config export/import
- backup and restore
- auto-update workflow

## Contributing

Issues and pull requests are welcome.

Recommended local workflow:

1. `npm install`
2. `npm run verify`
3. `npm run desktop`
4. test real Claude / Codex file sync before submitting changes

## License

This project is released under the [MIT License](LICENSE).
