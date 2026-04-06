## ADDED Requirements

### Requirement: Users can manage provider profiles
The system SHALL allow users to create, edit, list, and delete saved connection profiles for the `claude` and `codex` providers. Each profile MUST include a unique display name, provider type, API base URL, and a securely stored API key reference.

#### Scenario: Create a valid profile
- **WHEN** a user submits a new profile with a unique display name, a supported provider type, a valid API base URL, and an API key
- **THEN** the system stores the profile metadata
- **THEN** the system stores the API key in encrypted local secret storage
- **THEN** the new profile appears in the profile list

#### Scenario: Update an existing profile
- **WHEN** a user edits an existing profile and saves valid changes
- **THEN** the system updates the stored metadata for that profile
- **THEN** the system replaces the stored API key if the key was changed
- **THEN** the profile list reflects the updated values

#### Scenario: Delete a profile
- **WHEN** a user confirms deletion of an existing non-active profile
- **THEN** the system removes the profile metadata
- **THEN** the system removes the associated API key from encrypted local secret storage
- **THEN** the profile no longer appears in the profile list

#### Scenario: Delete an active profile is blocked
- **WHEN** a user attempts to delete the currently active profile
- **THEN** the system rejects the delete request
- **THEN** the system keeps the active profile unchanged
- **THEN** the system shows a validation message explaining that the active profile cannot be deleted

### Requirement: Profile input is validated before save
The system MUST reject profile changes that are incomplete, unsupported, or unsafe to persist.

#### Scenario: Missing required fields
- **WHEN** a user attempts to save a profile without a display name, provider type, API base URL, or API key
- **THEN** the system rejects the save request
- **THEN** the system highlights the missing fields to the user

#### Scenario: Unsupported provider type
- **WHEN** a user attempts to save a profile with a provider other than `claude` or `codex`
- **THEN** the system rejects the save request
- **THEN** the system shows a validation error explaining the supported providers

#### Scenario: Invalid API base URL
- **WHEN** a user attempts to save a profile with an API base URL that is not a valid absolute HTTPS URL
- **THEN** the system rejects the save request
- **THEN** the system shows a validation error for the API base URL field

### Requirement: Editing loads a visible provider draft
The system MUST load the current API key and connection values into the edit form when a saved profile is opened for editing.

#### Scenario: Open a stored profile for editing
- **WHEN** a user opens a saved profile for editing
- **THEN** the system returns the saved display name, provider, API base URL, and API key
- **THEN** the edit form shows the current API key directly instead of clearing the field

#### Scenario: Open the active profile for editing
- **WHEN** a user opens the currently active profile for editing
- **THEN** the system backfills the draft from the current live provider configuration when available
- **THEN** the edit form reflects the live API base URL and API key values

### Requirement: Editing an active profile re-syncs live provider configuration
The system MUST re-apply the live provider configuration after a successful save when the edited profile is currently active.

#### Scenario: Save changes to the active Claude profile
- **WHEN** a user edits the currently active Claude profile and saves valid changes
- **THEN** the system persists the updated profile metadata and encrypted API key
- **THEN** the system immediately re-applies the live Claude configuration
- **THEN** the Claude target file reflects the updated API base URL and API key without requiring a separate manual activation

#### Scenario: Save changes to the active Codex profile
- **WHEN** a user edits the currently active Codex profile and saves valid changes
- **THEN** the system persists the updated profile metadata and encrypted API key
- **THEN** the system immediately re-applies the live Codex configuration
- **THEN** the Codex target files reflect the updated API base URL and API key without requiring a separate manual activation

### Requirement: Local default profiles can be imported when the app starts empty
The system SHALL allow the user to import saved profiles from the existing local Claude and Codex live configuration when the app currently has no saved profiles.

#### Scenario: Import local defaults into an empty app
- **WHEN** the user triggers local default import and the app has no saved profiles
- **THEN** the system reads the existing live Claude and Codex configuration files
- **THEN** the system creates saved profiles for each provider that has a usable local configuration
- **THEN** the imported profiles appear in the profile list

#### Scenario: Local default import is blocked after profiles already exist
- **WHEN** the user triggers local default import after at least one profile has already been saved
- **THEN** the system rejects the import request
- **THEN** the app explains that local default import is only available before any profiles exist

### Requirement: The desktop UI supports bilingual locale switching
The system SHALL allow the user to switch the desktop UI between Simplified Chinese and English and remember the selected locale across restarts.

#### Scenario: Change the locale
- **WHEN** a user changes the UI locale from Chinese to English or from English to Chinese
- **THEN** the shell title, action labels, form labels, runtime panel, and target-path labels update to the selected locale

#### Scenario: Restore the selected locale
- **WHEN** the application restarts after the user selected a locale
- **THEN** the system restores the previously selected locale
- **THEN** the desktop UI renders in that locale on load
