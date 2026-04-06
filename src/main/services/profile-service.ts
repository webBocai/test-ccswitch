import { randomUUID } from 'node:crypto';
import { AppError } from '@shared/errors';
import { buildDefaultProviderConfigText } from '@shared/provider-config';
import {
  deleteProfileCommandSchema,
  getFieldErrors,
  normalizeProfileInput,
  profileDraftCommandSchema,
  providerProfileInputSchema
} from '@shared/schemas';
import type {
  AppStateView,
  DashboardSnapshot,
  DeleteProfileCommand,
  ExternalConfigTargets,
  ProfileDraftCommand,
  ProviderProfile,
  ProviderProfileDraft,
  ProviderProfileInput,
  ProviderProfileSummary,
  StoredMetadataState
} from '@shared/domain';
import type { AppPaths } from '../paths';
import type { MetadataRepository } from '../repositories/metadata-repository';
import type { SecretStore } from '../secrets/encrypted-secret-store';

export class ProfileService {
  constructor(
    private readonly metadataRepository: MetadataRepository,
    private readonly secretStore: SecretStore,
    private readonly paths: AppPaths,
    private readonly externalTargets: ExternalConfigTargets
  ) {}

  async listProfiles(): Promise<ProviderProfileSummary[]> {
    const state = await this.metadataRepository.read();
    return this.toProfileSummaries(state);
  }

  async getAppState(): Promise<AppStateView> {
    const state = await this.metadataRepository.read();

    return {
      activeProfileId: state.activeProfileId,
      lastSwitchResult: state.lastSwitchResult,
      effectiveConfigPath: this.paths.effectiveConfigFile,
      providerTargets: this.externalTargets
    };
  }

  async getDashboardSnapshot(): Promise<DashboardSnapshot> {
    const state = await this.metadataRepository.read();
    return this.toDashboardSnapshot(state);
  }

  async getProfileDraft(command: ProfileDraftCommand): Promise<ProviderProfileDraft> {
    const parsed = profileDraftCommandSchema.safeParse(command);

    if (!parsed.success) {
      throw new AppError(
        'validation_error',
        'A valid profile must be selected before editing it.',
        getFieldErrors(parsed.error)
      );
    }

    const { profile } = await this.metadataRepository.requireProfile(parsed.data.profileId);
    const apiKey = await this.secretStore.getSecret(profile.secretRef);

    if (!apiKey) {
      throw new AppError(
        'secret_not_found',
        `The API key for ${profile.displayName} is unavailable.`
      );
    }

    return {
      id: profile.id,
      displayName: profile.displayName,
      provider: profile.provider,
      apiBaseUrl: profile.apiBaseUrl,
      apiKey,
      providerConfigText:
        profile.providerConfigText ??
        buildDefaultProviderConfigText(profile.provider, profile.apiBaseUrl)
    };
  }

  async saveProfile(input: ProviderProfileInput): Promise<DashboardSnapshot> {
    const parsed = providerProfileInputSchema.safeParse(input);

    if (!parsed.success) {
      throw new AppError(
        'validation_error',
        'Please correct the highlighted profile fields.',
        getFieldErrors(parsed.error)
      );
    }

    const normalized = normalizeProfileInput(parsed.data);
    const currentState = await this.metadataRepository.read();
    const duplicate = currentState.profiles.find(
      (profile) =>
        profile.id !== normalized.id &&
        profile.displayName.toLocaleLowerCase() === normalized.displayName.toLocaleLowerCase()
    );

    if (duplicate) {
      throw new AppError('profile_conflict', 'Profile names must be unique.', {
        displayName: 'A profile with this display name already exists.'
      });
    }

    const existing = normalized.id
      ? currentState.profiles.find((profile) => profile.id === normalized.id)
      : undefined;

    if (normalized.id && !existing) {
      throw new AppError('profile_not_found', 'The profile you tried to edit no longer exists.');
    }

    const timestamp = new Date().toISOString();
    const profileId = existing?.id ?? randomUUID();
    const secretRef = existing?.secretRef ?? `profile:${profileId}`;
    const nextProfile: ProviderProfile = {
      id: profileId,
      displayName: normalized.displayName,
      provider: normalized.provider,
      apiBaseUrl: normalized.apiBaseUrl,
      secretRef,
      providerConfigText: normalized.providerConfigText,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp
    };

    const previousSecret = existing ? await this.secretStore.getSecret(secretRef) : null;

    await this.secretStore.saveSecret(secretRef, normalized.apiKey);

    try {
      const nextState: StoredMetadataState = {
        ...currentState,
        profiles: [
          ...currentState.profiles.filter((profile) => profile.id !== profileId),
          nextProfile
        ]
      };

      await this.metadataRepository.write(nextState);
    } catch (error) {
      if (previousSecret) {
        await this.secretStore.saveSecret(secretRef, previousSecret);
      } else {
        await this.secretStore.deleteSecret(secretRef);
      }

      throw error;
    }

    return this.getDashboardSnapshot();
  }

  async deleteProfile(command: DeleteProfileCommand): Promise<DashboardSnapshot> {
    const parsed = deleteProfileCommandSchema.safeParse(command);

    if (!parsed.success) {
      throw new AppError(
        'validation_error',
        'A valid profile must be selected before deleting it.',
        getFieldErrors(parsed.error)
      );
    }

    const { state, profile } = await this.metadataRepository.requireProfile(parsed.data.profileId);

    if (state.activeProfileId === profile.id) {
      throw new AppError(
        'profile_conflict',
        'Deactivate the current profile before deleting it.',
        {
          form: 'The active profile cannot be deleted.'
        }
      );
    }

    const existingSecret = await this.secretStore.getSecret(profile.secretRef);
    await this.secretStore.deleteSecret(profile.secretRef);

    try {
      await this.metadataRepository.write({
        ...state,
        profiles: state.profiles.filter((candidate) => candidate.id !== profile.id)
      });
    } catch (error) {
      if (existingSecret) {
        await this.secretStore.saveSecret(profile.secretRef, existingSecret);
      }

      throw error;
    }

    return this.getDashboardSnapshot();
  }

  private toDashboardSnapshot(state: StoredMetadataState): DashboardSnapshot {
    return {
      activeProfileId: state.activeProfileId,
      lastSwitchResult: state.lastSwitchResult,
      effectiveConfigPath: this.paths.effectiveConfigFile,
      providerTargets: this.externalTargets,
      profiles: this.toProfileSummaries(state)
    };
  }

  private toProfileSummaries(state: StoredMetadataState): ProviderProfileSummary[] {
    return [...state.profiles]
      .sort((left, right) => left.displayName.localeCompare(right.displayName))
      .map((profile) => ({
        id: profile.id,
        displayName: profile.displayName,
        provider: profile.provider,
        apiBaseUrl: profile.apiBaseUrl,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        isActive: profile.id === state.activeProfileId
      }));
  }
}
