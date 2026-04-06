import { AppError } from '@shared/errors';
import { STORAGE_SCHEMA_VERSION } from '@shared/domain';
import { storedSecretVaultSchema } from '@shared/schemas';
import type { StoredSecretVault } from '@shared/domain';
import { readJsonFile, writeJsonAtomic } from '../utils/atomic-file';
import type { SafeStorageClient } from './safe-storage-client';

export interface SecretStore {
  saveSecret(secretRef: string, secret: string): Promise<void>;
  getSecret(secretRef: string): Promise<string | null>;
  deleteSecret(secretRef: string): Promise<void>;
}

const EMPTY_VAULT: StoredSecretVault = {
  schemaVersion: STORAGE_SCHEMA_VERSION,
  entries: {}
};

export class EncryptedSecretStore implements SecretStore {
  constructor(
    private readonly vaultFilePath: string,
    private readonly safeStorageClient: SafeStorageClient
  ) {}

  async saveSecret(secretRef: string, secret: string): Promise<void> {
    this.assertEncryptionAvailable();

    const vault = await this.readVault();
    vault.entries[secretRef] = this.safeStorageClient.encryptString(secret).toString('base64');
    await writeJsonAtomic(this.vaultFilePath, storedSecretVaultSchema.parse(vault));
  }

  async getSecret(secretRef: string): Promise<string | null> {
    this.assertEncryptionAvailable();

    const vault = await this.readVault();
    const encrypted = vault.entries[secretRef];

    if (!encrypted) {
      return null;
    }

    return this.safeStorageClient.decryptString(Buffer.from(encrypted, 'base64'));
  }

  async deleteSecret(secretRef: string): Promise<void> {
    const vault = await this.readVault();
    delete vault.entries[secretRef];
    await writeJsonAtomic(this.vaultFilePath, storedSecretVaultSchema.parse(vault));
  }

  private async readVault(): Promise<StoredSecretVault> {
    const raw = await readJsonFile<StoredSecretVault>(this.vaultFilePath);

    if (!raw) {
      await writeJsonAtomic(this.vaultFilePath, EMPTY_VAULT);
      return {
        ...EMPTY_VAULT,
        entries: {}
      };
    }

    return storedSecretVaultSchema.parse(raw);
  }

  private assertEncryptionAvailable(): void {
    if (!this.safeStorageClient.isEncryptionAvailable()) {
      throw new AppError(
        'secure_storage_unavailable',
        'OS-backed secure storage is unavailable on this device.'
      );
    }
  }
}
