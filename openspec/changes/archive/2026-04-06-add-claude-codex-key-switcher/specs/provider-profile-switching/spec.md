## ADDED Requirements

### Requirement: Users can activate a saved provider profile
The system SHALL allow a user to select a saved Claude or Codex profile and make it the single active profile for the application.

#### Scenario: Activate a saved profile
- **WHEN** a user selects a saved profile and confirms activation
- **THEN** the system marks that profile as active
- **THEN** the system marks all other profiles as inactive
- **THEN** the system displays the active provider and profile name in the application state

#### Scenario: Restore active profile on app restart
- **WHEN** the application is launched after a profile was previously activated
- **THEN** the system restores the last active profile from persisted state
- **THEN** the application shows that profile as the current active configuration

### Requirement: Profile activation updates effective provider configuration atomically
The system MUST apply the selected profile's provider type, API base URL, and API key to the effective configuration as a single operation. If application fails, the previous effective configuration MUST remain unchanged.

#### Scenario: Successful activation updates internal and external configuration
- **WHEN** a user activates a saved profile and the provider configuration write succeeds
- **THEN** the system writes the selected provider type, API base URL, and API key to the internal effective configuration snapshot
- **THEN** the system writes the selected provider configuration to the real provider target files for that provider
- **THEN** the system records a successful switch result with a timestamp

#### Scenario: Activation failure preserves previous state
- **WHEN** a user activates a saved profile and the provider configuration write fails
- **THEN** the system keeps the previously active profile as active
- **THEN** the system preserves the previous effective configuration
- **THEN** the system records a failed switch result
- **THEN** the system shows an error message explaining that the switch was not applied

### Requirement: Claude activation updates the live Claude settings file
The system MUST update the Claude live settings file by merging the selected profile values into the existing Claude configuration.

#### Scenario: Activate a Claude profile
- **WHEN** a user activates a Claude profile
- **THEN** the system updates `~/.claude/settings.json`
- **THEN** the system writes `env.ANTHROPIC_AUTH_TOKEN`
- **THEN** the system writes `env.ANTHROPIC_API_KEY`
- **THEN** the system writes `env.ANTHROPIC_BASE_URL`
- **THEN** the system preserves unrelated fields already present in the Claude settings file

### Requirement: Codex activation updates the live Codex auth and config files
The system MUST update the Codex live auth and configuration files by merging the selected profile values into the existing Codex configuration.

#### Scenario: Activate a Codex profile
- **WHEN** a user activates a Codex profile
- **THEN** the system updates `~/.codex/auth.json` with `OPENAI_API_KEY`
- **THEN** the system updates `~/.codex/config.toml` with `model_provider = "custom"`
- **THEN** the system updates `[model_providers.custom]` with the selected API base URL and required custom-provider settings
- **THEN** the system preserves unrelated fields and TOML sections already present in the Codex configuration

#### Scenario: Read the active Codex configuration back from live files
- **WHEN** the system loads the currently active Codex profile for editing or local default import
- **THEN** the system reads `~/.codex/auth.json` for the current API key
- **THEN** the system reads `~/.codex/config.toml` for the current custom provider base URL when available
- **THEN** the system falls back to the default Codex API base URL when no custom base URL is present

### Requirement: The application shows the resolved live target paths
The system SHALL expose the resolved local target paths for Claude and Codex so the user can verify where configuration changes are being written.

#### Scenario: View target paths in the desktop UI
- **WHEN** the desktop UI loads the current application state
- **THEN** the system provides the resolved Claude and Codex target paths
- **THEN** the UI displays those paths in the runtime or target-path panel

### Requirement: The application locale is available in the native menu bar
The system SHALL expose bilingual locale switching through the Electron native menu bar and keep the renderer in sync with that choice.

#### Scenario: Switch locale from the native menu
- **WHEN** a user selects `中文` or `English` from the native menu bar
- **THEN** the menu labels update to the selected language
- **THEN** the renderer UI updates to the same language
- **THEN** the selected locale is restored after the app restarts

### Requirement: Users can edit provider-specific raw configuration with each saved profile
The system SHALL let the user edit and persist provider-specific raw configuration alongside the common API key and base URL fields.

#### Scenario: Edit a Claude profile with JSON settings
- **WHEN** a user edits a Claude profile
- **THEN** the UI shows a JSON editor for the Claude settings payload
- **THEN** the system persists that JSON with the saved profile
- **THEN** activation merges the saved JSON into `~/.claude/settings.json` while still writing the selected API key and base URL into `env`

#### Scenario: Edit a Codex profile with TOML settings
- **WHEN** a user edits a Codex profile
- **THEN** the UI shows a TOML editor for the Codex configuration payload
- **THEN** the system persists that TOML with the saved profile
- **THEN** activation merges the saved TOML into `~/.codex/config.toml` while still writing the selected API key to `~/.codex/auth.json`

### Requirement: Local default import is provider-aware
The system SHALL allow local default import to bring in a missing provider without being blocked by saved profiles for another provider.

#### Scenario: Import Codex after Claude already exists
- **WHEN** a Claude profile is already saved and the user runs local default import
- **THEN** the system still imports Codex from the live local Codex files when available
- **THEN** the existing Claude profile remains unchanged
