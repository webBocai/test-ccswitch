import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDesktopAppApi } from '@main/desktop-api';
import { createIpcHandlers } from '@main/ipc';
import type { ProviderAdapter } from '@main/providers/provider-adapters';
import { createMockSafeStorageClient } from '@main/secrets/safe-storage-client';
import { IPC_CHANNELS } from '@shared/ipc';
import { buildDefaultProviderConfigText } from '@shared/provider-config';
import type { ProviderProfileInput } from '@shared/domain';
import { createTestExternalTargets } from '../helpers/external-targets';
import { withTempDir } from '../helpers/temp-dir';

class FailingCodexAdapter implements ProviderAdapter {
  readonly provider = 'codex' as const;

  async apply(): Promise<never> {
    throw new Error('Codex target write failed.');
  }

  async readLiveConfig(): Promise<null> {
    return null;
  }
}

function createProfileInput(
  input: Omit<ProviderProfileInput, 'providerConfigText'> & { providerConfigText?: string }
): ProviderProfileInput {
  return {
    ...input,
    providerConfigText:
      input.providerConfigText ??
      buildDefaultProviderConfigText(input.provider, input.apiBaseUrl)
  };
}

describe('IPC workflow', () => {
  it('covers create, activate, restart restore, and failed rollback', async () => {
    await withTempDir(async (directory) => {
      const safeStorageClient = createMockSafeStorageClient();
      const externalTargets = createTestExternalTargets(directory);
      const initialApi = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets
      });
      const handlers = createIpcHandlers(initialApi);

      const created = await handlers[IPC_CHANNELS.saveProfile](createProfileInput({
        displayName: 'Claude Desktop',
        provider: 'claude',
        apiBaseUrl: 'https://api.anthropic.com',
        apiKey: 'claude-key'
      }));

      const createdSnapshot = created as Awaited<ReturnType<typeof initialApi.saveProfile>>;
      const claudeId = createdSnapshot.profiles[0]?.id;

      const activated = await handlers[IPC_CHANNELS.activateProfile]({
        profileId: claudeId
      });
      const activatedSnapshot = activated as Awaited<ReturnType<typeof initialApi.activateProfile>>;
      expect(activatedSnapshot.activeProfileId).toBe(claudeId);

      const restartedApi = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets
      });
      const restartedHandlers = createIpcHandlers(restartedApi);
      const restoredState = await restartedHandlers[IPC_CHANNELS.getAppState]();
      const restored = restoredState as Awaited<ReturnType<typeof restartedApi.getAppState>>;

      expect(restored.activeProfileId).toBe(claudeId);
      expect(restored.providerTargets.claude.settingsFile).toBe(externalTargets.claude.settingsFile);

      const claudeSettings = JSON.parse(
        await readFile(externalTargets.claude.settingsFile, 'utf8')
      ) as { env: Record<string, string> };
      expect(claudeSettings.env.ANTHROPIC_BASE_URL).toBe('https://api.anthropic.com');

      const withCodex = await restartedHandlers[IPC_CHANNELS.saveProfile](createProfileInput({
        displayName: 'Codex Desktop',
        provider: 'codex',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKey: 'codex-key'
      }));
      const withCodexSnapshot = withCodex as Awaited<ReturnType<typeof restartedApi.saveProfile>>;
      const codexId = withCodexSnapshot.profiles.find((profile) => profile.provider === 'codex')?.id;

      const failingApi = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets,
        providerAdapters: {
          codex: new FailingCodexAdapter()
        }
      });
      const failingHandlers = createIpcHandlers(failingApi);

      await expect(
        failingHandlers[IPC_CHANNELS.activateProfile]({
          profileId: codexId
        })
      ).rejects.toThrow('Unable to activate Codex Desktop');

      const rolledBackState = await failingHandlers[IPC_CHANNELS.getAppState]();
      const rolledBack = rolledBackState as Awaited<ReturnType<typeof failingApi.getAppState>>;

      expect(rolledBack.activeProfileId).toBe(claudeId);
      expect(rolledBack.lastSwitchResult?.status).toBe('failure');

      await expect(access(externalTargets.codex.authFile)).rejects.toBeTruthy();
      await expect(access(externalTargets.codex.configFile)).rejects.toBeTruthy();
    });
  });

  it('covers local import and visible draft loading through IPC', async () => {
    await withTempDir(async (directory) => {
      const safeStorageClient = createMockSafeStorageClient();
      const externalTargets = createTestExternalTargets(directory);

      await Promise.all([
        mkdir(dirname(externalTargets.claude.settingsFile), { recursive: true }),
        mkdir(dirname(externalTargets.codex.authFile), { recursive: true }),
        mkdir(dirname(externalTargets.codex.configFile), { recursive: true })
      ]);

      await writeFile(
        externalTargets.claude.settingsFile,
        `${JSON.stringify(
          {
            env: {
              ANTHROPIC_AUTH_TOKEN: 'claude-import-key',
              ANTHROPIC_BASE_URL: 'https://claude-import.example.com'
            }
          },
          null,
          2
        )}\n`
      );
      await writeFile(
        externalTargets.codex.authFile,
        `${JSON.stringify({ OPENAI_API_KEY: 'codex-import-key' }, null, 2)}\n`
      );
      await writeFile(
        externalTargets.codex.configFile,
        [
          'model_provider = "custom"',
          '',
          '[model_providers.custom]',
          'name = "custom"',
          'wire_api = "responses"',
          'requires_openai_auth = true',
          'base_url = "https://codex-import.example.com/v1"',
          ''
        ].join('\n')
      );

      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets
      });
      const handlers = createIpcHandlers(api);

      const imported = await handlers[IPC_CHANNELS.importLocalProfiles]();
      const importedSnapshot = imported as Awaited<ReturnType<typeof api.importLocalProfiles>>;
      const claudeId = importedSnapshot.profiles.find((profile) => profile.provider === 'claude')?.id;

      expect(importedSnapshot.profiles).toHaveLength(2);

      const draft = await handlers[IPC_CHANNELS.getProfileDraft]({
        profileId: claudeId
      });
      const claudeDraft = draft as Awaited<ReturnType<typeof api.getProfileDraft>>;

      expect(claudeDraft.apiKey).toBe('claude-import-key');
      expect(claudeDraft.apiBaseUrl).toBe('https://claude-import.example.com');
      expect(claudeDraft.providerConfigText).toContain('ANTHROPIC_AUTH_TOKEN');
    });
  });
});
