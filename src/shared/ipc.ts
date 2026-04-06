import type {
  ActivateProfileCommand,
  AppStateView,
  DashboardSnapshot,
  DeleteProfileCommand,
  ImportLocalProfilesCommand,
  ProfileDraftCommand,
  ProviderProfileDraft,
  ProviderProfileInput,
  ProviderProfileSummary
} from './domain';
import type { AppLocale } from './locale';

export const IPC_CHANNELS = {
  listProfiles: 'cc-switch:list-profiles',
  getAppState: 'cc-switch:get-app-state',
  getProfileDraft: 'cc-switch:get-profile-draft',
  getLocale: 'cc-switch:get-locale',
  importLocalProfiles: 'cc-switch:import-local-profiles',
  saveProfile: 'cc-switch:save-profile',
  deleteProfile: 'cc-switch:delete-profile',
  activateProfile: 'cc-switch:activate-profile'
} as const;

export const IPC_EVENTS = {
  localeChanged: 'cc-switch:locale-changed'
} as const;

export interface CcSwitchApi {
  listProfiles(): Promise<ProviderProfileSummary[]>;
  getAppState(): Promise<AppStateView>;
  getProfileDraft(command: ProfileDraftCommand): Promise<ProviderProfileDraft>;
  getLocale(): Promise<AppLocale>;
  onLocaleChanged(listener: (locale: AppLocale) => void): () => void;
  importLocalProfiles(command?: ImportLocalProfilesCommand): Promise<DashboardSnapshot>;
  saveProfile(input: ProviderProfileInput): Promise<DashboardSnapshot>;
  deleteProfile(command: DeleteProfileCommand): Promise<DashboardSnapshot>;
  activateProfile(command: ActivateProfileCommand): Promise<DashboardSnapshot>;
}

declare global {
  interface Window {
    ccSwitch: CcSwitchApi;
  }
}

export {};
