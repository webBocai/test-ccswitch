## Why

Users who switch between Claude and Codex today often have to manually rewrite API base URLs and API keys in local tooling or environment files. That workflow is slow, error-prone, and risky when handling secrets, so a focused desktop app is needed to make switching fast, predictable, and visible.

The initial implementation also proved that users expect the switch action to update the real local client files instead of only an app-internal snapshot, they want a more polished desktop UI with bilingual Chinese and English support, and they want provider-specific config editing that feels closer to `cc-switch`.

## What Changes

- Create a desktop application built with Vue 3, TypeScript, Electron, Ant Design Vue, and Tailwind CSS for managing Claude and Codex connection settings.
- Allow users to create, edit, validate, and delete saved connection profiles for Claude and Codex, including provider type, API base URL, API key, display name, and provider-specific raw config text.
- Allow users to activate a saved profile so the selected Claude or Codex configuration becomes the current local configuration used by the actual desktop clients.
- Sync the selected profile into the real local client files:
  - Claude: `~/.claude/settings.json`
  - Codex: `~/.codex/auth.json`
  - Codex: `~/.codex/config.toml`
- Persist non-secret profile metadata locally and store API keys in an Electron `safeStorage`-backed encrypted vault.
- Show the active provider/profile state, last switch result, resolved live target paths, and localized validation feedback in a bilingual desktop UI.
- Let users switch the application language from the native Electron menu bar so the desktop shell feels integrated with the platform.
- Re-sync the live provider configuration immediately when an already active profile is edited and saved.
- Show the current API key directly when editing a profile by loading the saved or live provider configuration back into the form, alongside a Claude JSON editor or Codex TOML editor for advanced settings.
- Offer a local default import flow that can bring in existing Claude and Codex live configuration when the app is empty and can still import a missing provider when another provider is already saved.
- Exclude multi-provider expansion, sync across devices, usage analytics, and team sharing from the first release.

## Capabilities

### New Capabilities
- `provider-profile-management`: Manage saved Claude and Codex connection profiles, including secure credential handling, validation, bilingual UI support, visible edit drafts, raw JSON/TOML config editing, local default import, and active-profile edit re-sync.
- `provider-profile-switching`: Activate a selected Claude or Codex profile and atomically apply its endpoint and API key to both the app snapshot and the real local provider files.

### Modified Capabilities
- None.

## Impact

- Creates a new Electron desktop application using Vue 3 and TypeScript.
- Requires a persistence layer for provider metadata plus encrypted local secret storage backed by Electron `safeStorage`.
- Introduces provider-specific validation and configuration write paths for Claude and Codex, including merge-safe writes to real local config files.
- Establishes UI flows for profile list, profile drawer form, provider-specific JSON/TOML editors, active state display, live target visibility, native menu-bar locale switching, and switch execution feedback.
