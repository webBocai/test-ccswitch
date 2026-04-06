import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STORAGE_SCHEMA_VERSION } from '@shared/domain';
import { getDefaultProviderBaseUrl } from '@shared/provider-config';
import { MetadataRepository } from '@main/repositories/metadata-repository';
import { withTempDir } from '../helpers/temp-dir';

describe('MetadataRepository', () => {
  it('initializes empty metadata and persists updates', async () => {
    await withTempDir(async (directory) => {
      const repository = new MetadataRepository(join(directory, 'profiles.json'));
      const initial = await repository.read();

      expect(initial).toEqual({
        schemaVersion: STORAGE_SCHEMA_VERSION,
        activeProfileId: null,
        lastSwitchResult: null,
        profiles: []
      });

      await repository.write({
        ...initial,
        activeProfileId: '11111111-1111-4111-8111-111111111111',
        profiles: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            displayName: 'Claude Team',
            provider: 'claude',
            apiBaseUrl: 'https://api.example.com',
            secretRef: 'profile:11111111-1111-4111-8111-111111111111',
            providerConfigText: '{\n  "env": {\n    "ANTHROPIC_BASE_URL": "https://api.example.com"\n  }\n}\n',
            createdAt: '2026-04-06T12:00:00.000Z',
            updatedAt: '2026-04-06T12:00:00.000Z'
          }
        ]
      });

      const reloaded = await repository.read();
      expect(reloaded.activeProfileId).toBe('11111111-1111-4111-8111-111111111111');
      expect(reloaded.profiles).toHaveLength(1);
      expect(reloaded.profiles[0]?.providerConfigText).toContain('ANTHROPIC_BASE_URL');
    });
  });

  it('migrates older metadata files that do not have providerConfigText yet', async () => {
    await withTempDir(async (directory) => {
      const metadataFile = join(directory, 'profiles.json');
      const repository = new MetadataRepository(metadataFile);

      await writeFile(
        metadataFile,
        `${JSON.stringify(
          {
            schemaVersion: STORAGE_SCHEMA_VERSION,
            activeProfileId: null,
            lastSwitchResult: null,
            profiles: [
              {
                id: '11111111-1111-4111-8111-111111111111',
                displayName: 'Legacy Codex',
                provider: 'codex',
                apiBaseUrl: getDefaultProviderBaseUrl('codex'),
                secretRef: 'profile:11111111-1111-4111-8111-111111111111',
                createdAt: '2026-04-06T12:00:00.000Z',
                updatedAt: '2026-04-06T12:00:00.000Z'
              }
            ]
          },
          null,
          2
        )}\n`
      );

      const reloaded = await repository.read();

      expect(reloaded.profiles[0]?.providerConfigText).toContain('model_provider = "custom"');
    });
  });
});
