import type {
  ActivateProfileCommand,
  AppStateView,
  DashboardSnapshot,
  DeleteProfileCommand,
  ExternalConfigTargets,
  ImportLocalProfilesCommand,
  ProfileDraftCommand,
  ProviderProfileDraft,
  ProviderProfileInput,
  ProviderKind,
  ProviderProfileSummary
} from '@shared/domain';
import type { AppLocale, SetLocaleCommand } from '@shared/locale';
import { importLocalProfilesCommandSchema, setLocaleCommandSchema } from '@shared/schemas';
import { createExternalConfigTargets } from './external-targets';
import type { AppPaths } from './paths';
import { createAppPaths } from './paths';
import { createProviderAdapters, type ProviderAdapterMap } from './providers/provider-adapters';
import { MetadataRepository } from './repositories/metadata-repository';
import { PreferencesRepository } from './repositories/preferences-repository';
import {
  EncryptedSecretStore,
  type SecretStore
} from './secrets/encrypted-secret-store';
import type { SafeStorageClient } from './secrets/safe-storage-client';
import { ProfileService } from './services/profile-service';
import { SwitchService } from './services/switch-service';

export interface DesktopAppApi {
  listProfiles(): Promise<ProviderProfileSummary[]>;
  getAppState(): Promise<AppStateView>;
  getProfileDraft(command: ProfileDraftCommand): Promise<ProviderProfileDraft>;
  getLocale(): Promise<AppLocale>;
  setLocale(command: SetLocaleCommand): Promise<AppLocale>;
  importLocalProfiles(command?: ImportLocalProfilesCommand): Promise<DashboardSnapshot>;
  saveProfile(input: ProviderProfileInput): Promise<DashboardSnapshot>;
  deleteProfile(command: DeleteProfileCommand): Promise<DashboardSnapshot>;
  activateProfile(command: ActivateProfileCommand): Promise<DashboardSnapshot>;
  getPaths(): AppPaths;
}

export interface CreateDesktopAppApiOptions {
  userDataDir: string;
  safeStorageClient?: SafeStorageClient;
  metadataRepository?: MetadataRepository;
  preferencesRepository?: PreferencesRepository;
  secretStore?: SecretStore;
  externalTargets?: ExternalConfigTargets;
  providerAdapters?: Partial<ProviderAdapterMap>;
}

class DesktopAppApiImpl implements DesktopAppApi {
  constructor(
    private readonly paths: AppPaths,
    private readonly profileService: ProfileService,
    private readonly switchService: SwitchService,
    private readonly providerAdapters: ProviderAdapterMap,
    private readonly preferencesRepository: PreferencesRepository
  ) {}

  listProfiles(): Promise<ProviderProfileSummary[]> {
    return this.profileService.listProfiles();
  }

  getAppState(): Promise<AppStateView> {
    return this.profileService.getAppState();
  }

  async getProfileDraft(command: ProfileDraftCommand): Promise<ProviderProfileDraft> {
    const draft = await this.profileService.getProfileDraft(command);
    const state = await this.profileService.getAppState();

    if (state.activeProfileId !== command.profileId) {
      return draft;
    }

    const liveConfig = await this.providerAdapters[draft.provider].readLiveConfig();

    if (!liveConfig) {
      return draft;
    }

    return {
      ...draft,
      apiBaseUrl: liveConfig.apiBaseUrl,
      apiKey: liveConfig.apiKey,
      providerConfigText: liveConfig.providerConfigText
    };
  }

  getLocale(): Promise<AppLocale> {
    return this.preferencesRepository.getLocale();
  }

  async setLocale(command: SetLocaleCommand): Promise<AppLocale> {
    const parsed = setLocaleCommandSchema.safeParse(command);

    if (!parsed.success) {
      throw new Error('A valid locale must be selected.');
    }

    return this.preferencesRepository.setLocale(parsed.data.locale);
  }

  async importLocalProfiles(command?: ImportLocalProfilesCommand): Promise<DashboardSnapshot> {
    const parsed = importLocalProfilesCommandSchema.safeParse(command ?? {});

    if (!parsed.success) {
      throw new Error('A valid provider must be selected before importing local defaults.');
    }

    const existingProfiles = await this.profileService.listProfiles();
    const requestedProviders = parsed.data.provider
      ? [parsed.data.provider]
      : (['claude', 'codex'] satisfies ProviderKind[]).filter(
          (provider) =>
            !existingProfiles.some((profile) => profile.provider === provider)
        );

    const liveImports = await Promise.all(
      requestedProviders.map(async (provider) => ({
        provider,
        liveConfig: await this.providerAdapters[provider].readLiveConfig()
      }))
    );

    const drafts = liveImports
      .map(({ provider, liveConfig }) => {
        if (!liveConfig) {
          return null;
        }

        return {
          displayName: this.createImportedName(provider, existingProfiles),
          provider,
          apiBaseUrl: liveConfig.apiBaseUrl,
          apiKey: liveConfig.apiKey,
          providerConfigText: liveConfig.providerConfigText
        } satisfies ProviderProfileInput;
      })
      .filter((draft): draft is ProviderProfileInput => draft !== null);

    if (drafts.length === 0) {
      if (parsed.data.provider) {
        const providerLabel = parsed.data.provider === 'claude' ? 'Claude' : 'Codex';
        throw new Error(`No local ${providerLabel} configuration could be imported.`);
      }

      throw new Error('No missing local Claude or Codex configuration could be imported.');
    }

    let snapshot: DashboardSnapshot | null = null;

    for (const draft of drafts) {
      snapshot = await this.profileService.saveProfile(draft);
    }

    if (!snapshot) {
      throw new Error('No local Claude or Codex configuration could be imported.');
    }

    return snapshot;
  }

  saveProfile(input: ProviderProfileInput): Promise<DashboardSnapshot> {
    return this.saveAndResyncIfActive(input);
  }

  deleteProfile(command: DeleteProfileCommand): Promise<DashboardSnapshot> {
    return this.profileService.deleteProfile(command);
  }

  activateProfile(command: ActivateProfileCommand): Promise<DashboardSnapshot> {
    return this.switchService.activateProfile(command);
  }

  getPaths(): AppPaths {
    return this.paths;
  }

  private async saveAndResyncIfActive(input: ProviderProfileInput): Promise<DashboardSnapshot> {
    const snapshot = await this.profileService.saveProfile(input);

    if (input.id && snapshot.activeProfileId === input.id) {
      return this.switchService.activateProfile({
        profileId: input.id
      });
    }

    return snapshot;
  }

  private createImportedName(
    provider: ProviderKind,
    existingProfiles: ProviderProfileSummary[]
  ): string {
    const baseName = provider === 'claude' ? 'Claude Imported' : 'Codex Imported';
    const existingNames = new Set(
      existingProfiles.map((profile) => profile.displayName.toLocaleLowerCase())
    );

    let candidate = baseName;
    let suffix = 2;

    while (existingNames.has(candidate.toLocaleLowerCase())) {
      candidate = `${baseName} ${suffix}`;
      suffix += 1;
    }

    return candidate;
  }
}

export function createDesktopAppApi(options: CreateDesktopAppApiOptions): DesktopAppApi {
  const paths = createAppPaths(options.userDataDir);
  const externalTargets = options.externalTargets ?? createExternalConfigTargets();
  const metadataRepository = options.metadataRepository ?? new MetadataRepository(paths.metadataFile);
  const preferencesRepository =
    options.preferencesRepository ?? new PreferencesRepository(paths.preferencesFile);

  const secretStore =
    options.secretStore ??
    new EncryptedSecretStore(
      paths.secretVaultFile,
      options.safeStorageClient ??
        (() => {
          throw new Error('safeStorageClient is required when no custom secretStore is provided.');
        })()
    );

  const profileService = new ProfileService(
    metadataRepository,
    secretStore,
    paths,
    externalTargets
  );
  const providerAdapters = createProviderAdapters(paths, externalTargets, options.providerAdapters);
  const switchService = new SwitchService(
    metadataRepository,
    secretStore,
    providerAdapters,
    profileService
  );

  return new DesktopAppApiImpl(
    paths,
    profileService,
    switchService,
    providerAdapters,
    preferencesRepository
  );
}
