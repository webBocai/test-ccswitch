import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EncryptedSecretStore } from '@main/secrets/encrypted-secret-store';
import { createMockSafeStorageClient } from '@main/secrets/safe-storage-client';
import { withTempDir } from '../helpers/temp-dir';

describe('EncryptedSecretStore', () => {
  it('saves, loads, and deletes encrypted secrets', async () => {
    await withTempDir(async (directory) => {
      const store = new EncryptedSecretStore(
        join(directory, 'secrets.vault.json'),
        createMockSafeStorageClient()
      );

      await store.saveSecret('profile:claude', 'my-secret');
      expect(await store.getSecret('profile:claude')).toBe('my-secret');

      await store.deleteSecret('profile:claude');
      expect(await store.getSecret('profile:claude')).toBeNull();
    });
  });
});
