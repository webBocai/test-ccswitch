export const STORAGE_SCHEMA_VERSION = 1 as const;
export const SUPPORTED_PROVIDERS = ['claude', 'codex'] as const;

export type ProviderKind = (typeof SUPPORTED_PROVIDERS)[number];
export type SwitchResultStatus = 'success' | 'failure';
export type ProviderConfigFormat = 'json' | 'toml';

export interface ProviderProfileInput {
  id?: string;
  displayName: string;
  provider: ProviderKind;
  apiBaseUrl: string;
  apiKey: string;
  providerConfigText: string;
}

export interface ProviderProfileDraft extends ProviderProfileInput {
  id: string;
}

export interface ProviderProfile {
  id: string;
  displayName: string;
  provider: ProviderKind;
  apiBaseUrl: string;
  secretRef: string;
  providerConfigText: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderProfileSummary {
  id: string;
  displayName: string;
  provider: ProviderKind;
  apiBaseUrl: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface ActivateProfileCommand {
  profileId: string;
}

export interface ProfileDraftCommand {
  profileId: string;
}

export interface ImportLocalProfilesCommand {
  provider?: ProviderKind;
}

export interface DeleteProfileCommand {
  profileId: string;
}

export interface SwitchResult {
  status: SwitchResultStatus;
  profileId: string;
  displayName: string;
  provider: ProviderKind;
  timestamp: string;
  message?: string;
  effectiveConfigPath?: string;
  providerConfigPath?: string;
}

export interface ExternalConfigTargets {
  codex: {
    rootDir: string;
    authFile: string;
    configFile: string;
  };
  claude: {
    rootDir: string;
    settingsFile: string;
  };
}

export interface AppStateView {
  activeProfileId: string | null;
  lastSwitchResult: SwitchResult | null;
  effectiveConfigPath: string;
  providerTargets: ExternalConfigTargets;
}

export interface DashboardSnapshot extends AppStateView {
  profiles: ProviderProfileSummary[];
}

export interface StoredMetadataState {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  activeProfileId: string | null;
  lastSwitchResult: SwitchResult | null;
  profiles: ProviderProfile[];
}

export interface StoredSecretVault {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  entries: Record<string, string>;
}

export interface ProviderRuntimeConfig {
  profileId: string;
  displayName: string;
  provider: ProviderKind;
  apiBaseUrl: string;
  apiKey: string;
  providerConfigText: string;
}

export interface ProviderExportFile {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  profileId: string;
  provider: ProviderKind;
  exportedAt: string;
  endpoint: string;
  environment: Record<string, string>;
}

export interface ActivatedProviderConfig {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  profileId: string;
  displayName: string;
  provider: ProviderKind;
  apiBaseUrl: string;
  apiKey: string;
  activatedAt: string;
  providerConfigPath: string;
}

export interface ProviderApplyResult {
  effectiveConfigPath: string;
  providerConfigPath: string;
  syncedPaths: string[];
}

export type ProviderProfileField =
  | 'displayName'
  | 'provider'
  | 'apiBaseUrl'
  | 'apiKey'
  | 'providerConfigText'
  | 'profileId'
  | 'form';

export type FieldErrors = Partial<Record<ProviderProfileField, string>>;
