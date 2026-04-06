## 1. Project Setup

- [x] 1.1 Scaffold the Electron + Vue 3 + TypeScript desktop application structure, including renderer, main, and preload entry points
- [x] 1.2 Add core dependencies for desktop packaging, typed IPC, secure secret storage, schema validation, Ant Design Vue, Tailwind CSS, and vue-i18n
- [x] 1.3 Configure build, lint, and test scripts for renderer and Electron process code

## 2. Domain Models And Persistence

- [x] 2.1 Define shared TypeScript models and validation schemas for provider profiles, activation commands, and switch result state
- [x] 2.2 Implement a metadata repository that stores versioned profile data, active profile state, and last switch result in the Electron user data directory
- [x] 2.3 Implement a secret storage service backed by the OS credential store for saving, loading, replacing, and deleting API keys by profile ID
- [x] 2.4 Implement profile CRUD application services that combine validation, metadata persistence, and secret storage updates
- [x] 2.5 Implement profile-draft loading and local default import services that can read existing Claude and Codex live configuration into saved profiles, including missing-provider import when another provider already exists

## 3. Provider Switching Engine

- [x] 3.1 Create a provider adapter contract and implement Claude and Codex adapters that merge updates into the real local client files for each provider, preserve unrelated live settings, and round-trip provider-specific raw JSON/TOML config for edit/import flows
- [x] 3.2 Implement atomic file-write utilities and an effective configuration writer that preserves the last known-good state on failure across internal snapshot files and external provider targets
- [x] 3.3 Implement the switch service that resolves a selected profile, applies it through the correct adapter, records the last switch result, and re-syncs the live config when an active profile is edited
- [x] 3.4 Expose typed IPC handlers in the preload and main process for profile listing, profile save/delete, active profile lookup, and profile activation

## 4. Renderer UI

- [x] 4.1 Build the profile management screen with provider list, polished desktop card layout, create/edit drawer form, validation feedback, and delete confirmation
- [x] 4.2 Build the active state panel showing current provider, profile name, last switch timestamp, failure messages, and the resolved live target paths for Claude and Codex
- [x] 4.3 Wire renderer actions to the preload API and handle loading, success, and error states for CRUD, activation, and active-profile edit re-sync flows
- [x] 4.4 Add bilingual Chinese and English UI support with persisted locale switching across the native menu bar and renderer
- [x] 4.5 Show the current API key directly in the edit form, add provider-specific raw config editors for Claude JSON and Codex TOML, and allow importing missing local provider defaults without blocking on unrelated saved profiles

## 5. Verification

- [x] 5.1 Add unit tests for schema validation, metadata repository behavior, secret store integration boundaries, switch service success/failure paths, live file merge preservation, active-profile edit re-sync, live draft loading, raw JSON/TOML editor validation, and missing-provider local default import
- [x] 5.2 Add integration or smoke tests for the IPC workflow covering profile creation, profile activation, app restart restore, failed activation rollback, local default import, profile-draft loading, and provider-config round-tripping
- [x] 5.3 Run an end-to-end manual verification pass for Claude and Codex profile switching, real local config file updates, bilingual UI behavior, provider-specific JSON/TOML editing, and native menu-bar locale switching on the primary supported desktop platform
