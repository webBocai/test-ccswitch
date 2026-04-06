import { AppError } from '@shared/errors';
import { STORAGE_SCHEMA_VERSION } from '@shared/domain';
import { storedMetadataStateSchema } from '@shared/schemas';
import type { StoredMetadataState } from '@shared/domain';
import { readJsonFile, writeJsonAtomic } from '../utils/atomic-file';

const EMPTY_STATE: StoredMetadataState = {
  schemaVersion: STORAGE_SCHEMA_VERSION,
  activeProfileId: null,
  lastSwitchResult: null,
  profiles: []
};

export class MetadataRepository {
  constructor(private readonly metadataFilePath: string) {}

  async read(): Promise<StoredMetadataState> {
    const raw = await readJsonFile<StoredMetadataState>(this.metadataFilePath);

    if (!raw) {
      await writeJsonAtomic(this.metadataFilePath, EMPTY_STATE);
      return {
        ...EMPTY_STATE,
        profiles: []
      };
    }

    return storedMetadataStateSchema.parse(raw);
  }

  async write(nextState: StoredMetadataState): Promise<StoredMetadataState> {
    const parsed = storedMetadataStateSchema.parse(nextState);
    await writeJsonAtomic(this.metadataFilePath, parsed);
    return parsed;
  }

  async requireProfile(profileId: string) {
    const state = await this.read();
    const profile = state.profiles.find((candidate) => candidate.id === profileId);

    if (!profile) {
      throw new AppError('profile_not_found', 'The selected profile no longer exists.');
    }

    return { state, profile };
  }
}
