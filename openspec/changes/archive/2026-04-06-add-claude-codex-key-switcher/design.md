## Context

This is a greenfield desktop application that helps users switch between Claude and Codex connection settings without manually editing local configuration by hand. The current first release includes profile CRUD, encrypted API key storage, atomic profile activation, bilingual UI support, synchronization into the real local config files used by Claude and Codex, visible edit drafts, provider-specific raw JSON/TOML editors, and local default import that can still bring in a missing provider after another provider has already been saved.

The technical stack is Vue 3 + TypeScript in the renderer and Electron for desktop packaging and privileged host access. Because API keys are sensitive, the renderer cannot be treated as a trusted secret boundary. The design therefore keeps secret storage, file writes, draft loading, and activation logic in the Electron main process behind a typed preload bridge.

## Goals / Non-Goals

**Goals:**
- Build a desktop shell with a Vue renderer, Electron main process, and typed preload bridge.
- Support saved profiles for `claude` and `codex` with display name, base URL, provider type, API key, and provider-specific raw config text.
- Store profile metadata locally while keeping API keys in an Electron `safeStorage`-backed encrypted vault.
- Make profile activation atomic so partial writes do not leave the app or the external provider files in an inconsistent state.
- Sync selected profiles into the real local Claude and Codex configuration files while preserving unrelated settings.
- Read the live Claude and Codex configuration back into editable drafts so the user can see and edit the current API key, connection values, and provider-specific JSON/TOML settings.
- Provide a local import path that creates saved profiles from existing live Claude and Codex configuration when the app starts empty and can still import whichever provider is missing later.
- Provide a polished bilingual Chinese and English UI with clear target path visibility and switch feedback.
- Keep the switch engine extensible so additional providers can be added later without rewriting the UI flow.

**Non-Goals:**
- Multi-device sync, account sharing, usage analytics, or remote profile backup.
- A generalized plugin marketplace for arbitrary AI providers in v1.
- Rich automation features such as tray control, shortcuts, or background daemon behavior.
- Complex enterprise credential policies such as team vault integration or audit logging.

## Decisions

### 1. Electron main process owns profile state, draft loading, and switching

The Electron main process is the source of truth for profile metadata, encrypted secrets, active profile state, switch execution, external file synchronization, and live draft loading. The Vue renderer requests data and issues commands only through a preload bridge exposed with `contextBridge`.

Why:
- Secrets and file-system writes stay out of the renderer.
- Validation, import, and switching logic remain in one trusted process.
- The UI can evolve later without changing persistence or switching behavior.

Alternative considered:
- Storing everything in the renderer and enabling Node access there. Rejected because it weakens the security boundary and makes secret handling harder to control.

### 2. Split storage between JSON metadata and an encrypted local secret vault

Profile metadata is stored in a versioned JSON file under Electron `app.getPath('userData')`, while API keys are stored separately in a local encrypted vault file. The vault entries are encrypted and decrypted with Electron `safeStorage`, and metadata stores a `secretRef` instead of the raw API key.

Why:
- JSON is simple, inspectable, and easy to migrate for a small v1 dataset.
- `safeStorage` gives OS-backed encryption primitives without introducing a native dependency such as `keytar`.
- Metadata and secrets remain separated, which limits accidental exposure in ordinary state files.

Alternative considered:
- `keytar` for secret storage. Rejected in the implemented version to reduce packaging complexity and keep secrets in a local encrypted vault managed directly by the app.
- SQLite for all data. Rejected for v1 because the dataset is small and the operational complexity is unnecessary.

### 3. Use a provider adapter layer for live configuration writes and reads

Activation is implemented by a `SwitchService` that loads the selected profile metadata, resolves the API key from the encrypted vault, and passes the normalized configuration to a provider adapter. Each adapter implements an `apply` contract and a `readLiveConfig` contract and owns provider-specific file reads, merges, and writes.

The implemented provider targets are:
- Claude: `~/.claude/settings.json`
- Codex: `~/.codex/auth.json`
- Codex: `~/.codex/config.toml`

Claude updates `env.ANTHROPIC_AUTH_TOKEN`, `env.ANTHROPIC_API_KEY`, and `env.ANTHROPIC_BASE_URL` inside `settings.json`. Codex updates `OPENAI_API_KEY` in `auth.json` and sets `model_provider = "custom"` plus `[model_providers.custom]` values in `config.toml`. Existing unrelated fields and sections are preserved by merging into the current file contents before writing.

The adapter read path is used for two user-facing behaviors:
- backfilling the edit form for the currently active profile, so the user sees the real current key and endpoint
- importing default profiles from the existing local Claude and Codex configuration when the app has no saved profiles yet, or when only one provider is still missing

Why:
- Provider-specific behavior stays isolated from the generic profile workflow.
- The service can add more providers later without changing profile CRUD.
- Merge-safe provider writes and reads are easier to test when the side effects are wrapped in adapters.

Alternative considered:
- Embedding provider-specific read/write logic directly in the UI or repository layer. Rejected because it mixes concerns and makes later expansion brittle.

### 4. Make internal snapshot writes and external provider writes atomic together

The app writes both its internal snapshot files and the external provider files with a shared atomic text-file utility based on temp files, backup files, and replace-on-success semantics. A failed activation preserves the previously active profile and restores the prior file state.

Why:
- Prevents the app snapshot from drifting away from the live provider files.
- Matches the requirement that failed switches preserve the previous effective state.
- Centralizes failure handling and rollback behavior.

Alternative considered:
- Writing internal and external files independently. Rejected because partial success would create confusing and inconsistent state.

### 5. Re-apply the live configuration when an active profile is edited

Saving a profile updates metadata and encrypted secrets first. If the edited profile is currently active, the app immediately routes through the same activation path again so the real provider files are refreshed without requiring a separate manual switch.

Why:
- Matches user expectation that editing the active configuration should update the live client files immediately.
- Keeps a single switch pathway for both explicit activation and active-profile edits.
- Avoids duplicate write logic in the profile CRUD service.

Alternative considered:
- Requiring the user to click `Activate` again after editing. Rejected because the active profile card cannot be activated in the current UI and the behavior felt broken during acceptance.

### 6. Expose editable drafts and import actions through the typed preload API

The preload bridge exposes two extra desktop actions beyond CRUD and activation:
- loading a profile draft with the current API key for editing
- importing local default provider profiles from the live Claude and Codex configuration files

When the requested draft belongs to the currently active profile, the main process backfills the draft from the live provider files before returning it to the renderer.

Why:
- The user explicitly wants the current key to remain visible while editing.
- The renderer still avoids direct secret-store or filesystem access.
- The same live-read behavior can serve both editing and empty-state import.

Alternative considered:
- Returning only stored metadata and forcing the renderer to keep the key hidden. Rejected because it felt broken in practice and diverged from the expected `cc-switch` behavior.

### 7. Share validation and locale-aware UI state between the native menu bar and renderer

The project defines shared TypeScript domain models and schema validation for profile input and activation requests. The renderer uses the same schemas for form feedback, while the main process re-validates every incoming command. Locale state is persisted in the main process and exposed through typed IPC so both the Electron native menu bar and the Vue renderer stay in sync.

Why:
- Prevents drift between form checks and backend enforcement.
- Keeps validation messages consistent.
- Makes the UI feel closer to a production desktop tool instead of a bare prototype.
- Lets the platform-native menu labels follow the selected language immediately.

Alternative considered:
- Renderer-only form validation and renderer-only locale state. Rejected because IPC commands must still be treated as untrusted, the user explicitly requested bilingual support, and the native menu bar also needs the same locale state.

## Risks / Trade-offs

- [Electron `safeStorage` availability differs by platform] -> Mitigation: wrap it behind a `SafeStorageClient` interface and expose one clear error surface when encryption is unavailable.
- [External provider config formats may change over time] -> Mitigation: isolate file-shape assumptions inside provider adapters and cover merge and read-back behavior with tests.
- [Atomic writes add implementation complexity] -> Mitigation: centralize them in a shared utility and reuse the same rollback behavior for internal and external files.
- [UI polish, localization, and import affordances add renderer complexity] -> Mitigation: keep the screen model small and rely on a typed preload API rather than pulling host logic into the renderer.

## Migration Plan

This is a new application, so there is no production data migration on first release. On first launch the app will:

1. Create the user data directory if it does not exist.
2. Initialize the metadata file with an empty profile list and no active profile.
3. Initialize the encrypted secret vault when a profile is first saved.
4. Resolve the live provider target paths from the current user home directory.
5. Allow the renderer to import default profiles from the current live provider files when the saved profile list is still empty.

If a future release changes metadata shape, the app will run an in-place migration from the stored schema version before loading profiles. The current implementation already backfills default provider-config text when older metadata is missing that field. Rollback for v1 is limited to uninstalling the app and removing the local metadata file plus encrypted vault.

## Resolved Questions

- The concrete v1 external configuration targets are `~/.claude/settings.json`, `~/.codex/auth.json`, and `~/.codex/config.toml`.
- Deleting the active profile is blocked in the UI and in the profile service.
