import { AppError } from '@shared/errors';
import { activateProfileCommandSchema, getFieldErrors } from '@shared/schemas';
import type {
  ActivateProfileCommand,
  DashboardSnapshot,
  ProviderRuntimeConfig,
  StoredMetadataState,
  SwitchResult
} from '@shared/domain';
import type { MetadataRepository } from '../repositories/metadata-repository';
import type { SecretStore } from '../secrets/encrypted-secret-store';
import type { ProfileService } from './profile-service';
import type { ProviderAdapterMap } from '../providers/provider-adapters';
import { getErrorMessage } from '../utils/error-message';

export class SwitchService {
  constructor(
    private readonly metadataRepository: MetadataRepository,
    private readonly secretStore: SecretStore,
    private readonly providerAdapters: ProviderAdapterMap,
    private readonly profileService: ProfileService
  ) {}

  async activateProfile(command: ActivateProfileCommand): Promise<DashboardSnapshot> {
    const parsed = activateProfileCommandSchema.safeParse(command);

    if (!parsed.success) {
      throw new AppError(
        'validation_error',
        'A valid profile must be selected before activation.',
        getFieldErrors(parsed.error)
      );
    }

    const { state, profile } = await this.metadataRepository.requireProfile(parsed.data.profileId);

    try {
      const apiKey = await this.secretStore.getSecret(profile.secretRef);

      if (!apiKey) {
        throw new AppError(
          'secret_not_found',
          `The API key for ${profile.displayName} is unavailable.`
        );
      }

      const providerConfig: ProviderRuntimeConfig = {
        profileId: profile.id,
        displayName: profile.displayName,
        provider: profile.provider,
        apiBaseUrl: profile.apiBaseUrl,
        apiKey,
        providerConfigText: profile.providerConfigText
      };

      const activatedAt = new Date().toISOString();
      const applyResult = await this.providerAdapters[profile.provider].apply(
        providerConfig,
        activatedAt
      );

      await this.metadataRepository.write({
        ...state,
        activeProfileId: profile.id,
        lastSwitchResult: this.createSwitchResult(
          'success',
          state,
          profile.id,
          profile.displayName,
          profile.provider,
          `Activated ${profile.displayName}. Synced ${applyResult.syncedPaths.join(', ')}.`,
          applyResult.effectiveConfigPath,
          applyResult.providerConfigPath
        )
      });

      return this.profileService.getDashboardSnapshot();
    } catch (error) {
      await this.metadataRepository.write({
        ...state,
        lastSwitchResult: this.createSwitchResult(
          'failure',
          state,
          profile.id,
          profile.displayName,
          profile.provider,
          getErrorMessage(error)
        )
      });

      throw new AppError(
        'switch_failed',
        `Unable to activate ${profile.displayName}. ${getErrorMessage(error)}`
      );
    }
  }

  private createSwitchResult(
    status: SwitchResult['status'],
    state: StoredMetadataState,
    profileId: string,
    displayName: string,
    provider: SwitchResult['provider'],
    message: string,
    effectiveConfigPath?: string,
    providerConfigPath?: string
  ): SwitchResult {
    return {
      status,
      profileId,
      displayName,
      provider,
      timestamp: new Date().toISOString(),
      message,
      effectiveConfigPath:
        status === 'success'
          ? effectiveConfigPath
          : state.lastSwitchResult?.effectiveConfigPath,
      providerConfigPath:
        status === 'success' ? providerConfigPath : state.lastSwitchResult?.providerConfigPath
    };
  }
}
