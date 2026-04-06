import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import * as TOML from '@iarna/toml';
import { describe, expect, it } from 'vitest';
import { createDesktopAppApi } from '@main/desktop-api';
import type { ProviderAdapter } from '@main/providers/provider-adapters';
import { createMockSafeStorageClient } from '@main/secrets/safe-storage-client';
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

describe('SwitchService', () => {
  it('activates a saved profile and records success', async () => {
    await withTempDir(async (directory) => {
      const externalTargets = createTestExternalTargets(directory);
      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const created = await api.saveProfile(createProfileInput({
        displayName: 'Claude Primary',
        provider: 'claude',
        apiBaseUrl: 'https://api.anthropic.com',
        apiKey: 'claude-secret'
      }));

      const profileId = created.profiles[0]?.id;

      expect(profileId).toBeTruthy();

      const activated = await api.activateProfile({
        profileId: profileId!
      });

      expect(activated.activeProfileId).toBe(profileId);
      expect(activated.lastSwitchResult?.status).toBe('success');
      expect(activated.lastSwitchResult?.effectiveConfigPath).toContain('effective-config.json');
      expect(activated.providerTargets.claude.settingsFile).toBe(externalTargets.claude.settingsFile);

      const settings = JSON.parse(await readFile(externalTargets.claude.settingsFile, 'utf8')) as {
        env: Record<string, string>;
      };

      expect(settings.env.ANTHROPIC_AUTH_TOKEN).toBe('claude-secret');
      expect(settings.env.ANTHROPIC_API_KEY).toBe('claude-secret');
      expect(settings.env.ANTHROPIC_BASE_URL).toBe('https://api.anthropic.com');
    });
  });

  it('re-syncs the live Claude file when the active profile is edited', async () => {
    await withTempDir(async (directory) => {
      const externalTargets = createTestExternalTargets(directory);
      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const created = await api.saveProfile(createProfileInput({
        displayName: 'Claude Primary',
        provider: 'claude',
        apiBaseUrl: 'https://api.anthropic.com',
        apiKey: 'claude-secret'
      }));
      const profileId = created.profiles[0]!.id;

      await api.activateProfile({ profileId });

      const updated = await api.saveProfile(createProfileInput({
        id: profileId,
        displayName: 'Claude Primary',
        provider: 'claude',
        apiBaseUrl: 'https://api.example-proxy.com',
        apiKey: 'claude-secret-updated'
      }));

      const settings = JSON.parse(await readFile(externalTargets.claude.settingsFile, 'utf8')) as {
        env: Record<string, string>;
      };

      expect(updated.activeProfileId).toBe(profileId);
      expect(updated.lastSwitchResult?.status).toBe('success');
      expect(settings.env.ANTHROPIC_AUTH_TOKEN).toBe('claude-secret-updated');
      expect(settings.env.ANTHROPIC_API_KEY).toBe('claude-secret-updated');
      expect(settings.env.ANTHROPIC_BASE_URL).toBe('https://api.example-proxy.com');
    });
  });

  it('activates codex and writes auth.json plus config.toml', async () => {
    await withTempDir(async (directory) => {
      const externalTargets = createTestExternalTargets(directory);
      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const created = await api.saveProfile(createProfileInput({
        displayName: 'Codex Primary',
        provider: 'codex',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKey: 'codex-secret'
      }));

      const profileId = created.profiles[0]?.id;
      await api.activateProfile({ profileId: profileId! });

      const auth = JSON.parse(await readFile(externalTargets.codex.authFile, 'utf8')) as Record<
        string,
        string
      >;
      const configToml = await readFile(externalTargets.codex.configFile, 'utf8');

      expect(auth.OPENAI_API_KEY).toBe('codex-secret');
      expect(configToml).toContain('model_provider = "custom"');
      expect(configToml).toContain('base_url = "https://api.openai.com/v1"');
    });
  });

  it('loads the visible editor draft from the active Codex live files', async () => {
    await withTempDir(async (directory) => {
      const externalTargets = createTestExternalTargets(directory);

      await Promise.all([
        mkdir(dirname(externalTargets.codex.authFile), { recursive: true }),
        mkdir(dirname(externalTargets.codex.configFile), { recursive: true })
      ]);

      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const created = await api.saveProfile(createProfileInput({
        displayName: 'Codex Primary',
        provider: 'codex',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKey: 'stored-codex-secret'
      }));
      const profileId = created.profiles[0]!.id;

      await api.activateProfile({ profileId });

      await writeFile(
        externalTargets.codex.authFile,
        `${JSON.stringify({ OPENAI_API_KEY: 'live-codex-secret' }, null, 2)}\n`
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
          'base_url = "https://proxy.example.com/v1"',
          ''
        ].join('\n')
      );

      const draft = await api.getProfileDraft({ profileId });

      expect(draft.apiKey).toBe('live-codex-secret');
      expect(draft.apiBaseUrl).toBe('https://proxy.example.com/v1');
      expect(draft.providerConfigText).toContain('model_provider = "custom"');
    });
  });

  it('imports local Claude and Codex defaults when no profiles exist', async () => {
    await withTempDir(async (directory) => {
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
              ANTHROPIC_AUTH_TOKEN: 'claude-import-secret',
              ANTHROPIC_BASE_URL: 'https://claude-proxy.example.com'
            }
          },
          null,
          2
        )}\n`
      );
      await writeFile(
        externalTargets.codex.authFile,
        `${JSON.stringify({ OPENAI_API_KEY: 'codex-import-secret' }, null, 2)}\n`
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
          'base_url = "https://codex-proxy.example.com/v1"',
          ''
        ].join('\n')
      );

      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const imported = await api.importLocalProfiles();
      const claudeProfile = imported.profiles.find((profile) => profile.provider === 'claude');
      const codexProfile = imported.profiles.find((profile) => profile.provider === 'codex');

      expect(imported.profiles).toHaveLength(2);
      expect(claudeProfile?.displayName).toBe('Claude Imported');
      expect(codexProfile?.displayName).toBe('Codex Imported');

      const claudeDraft = await api.getProfileDraft({ profileId: claudeProfile!.id });
      const codexDraft = await api.getProfileDraft({ profileId: codexProfile!.id });

      expect(claudeDraft.apiKey).toBe('claude-import-secret');
      expect(claudeDraft.apiBaseUrl).toBe('https://claude-proxy.example.com');
      expect(codexDraft.apiKey).toBe('codex-import-secret');
      expect(codexDraft.apiBaseUrl).toBe('https://codex-proxy.example.com/v1');
      expect(codexDraft.providerConfigText).toContain('base_url = "https://codex-proxy.example.com/v1"');
    });
  });

  it('imports the missing provider even when another provider profile already exists', async () => {
    await withTempDir(async (directory) => {
      const externalTargets = createTestExternalTargets(directory);

      await Promise.all([
        mkdir(dirname(externalTargets.codex.authFile), { recursive: true }),
        mkdir(dirname(externalTargets.codex.configFile), { recursive: true })
      ]);

      await writeFile(
        externalTargets.codex.authFile,
        `${JSON.stringify({ OPENAI_API_KEY: 'codex-import-secret' }, null, 2)}\n`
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
          'base_url = "https://codex-proxy.example.com/v1"',
          ''
        ].join('\n')
      );

      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      await api.saveProfile(
        createProfileInput({
          displayName: 'Claude Existing',
          provider: 'claude',
          apiBaseUrl: 'https://api.anthropic.com',
          apiKey: 'claude-secret'
        })
      );

      const imported = await api.importLocalProfiles();
      const codexProfile = imported.profiles.find((profile) => profile.provider === 'codex');

      expect(imported.profiles).toHaveLength(2);
      expect(codexProfile?.displayName).toBe('Codex Imported');
    });
  });

  it('merges into existing provider files without removing unrelated settings', async () => {
    await withTempDir(async (directory) => {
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
            theme: 'light',
            env: {
              EXTRA_FLAG: 'keep-me'
            }
          },
          null,
          2
        )}\n`
      );

      await writeFile(
        externalTargets.codex.authFile,
        `${JSON.stringify(
          {
            refreshToken: 'keep-me'
          },
          null,
          2
        )}\n`
      );

      await writeFile(
        externalTargets.codex.configFile,
        [
          'approval_policy = "never"',
          '',
          '[projects."C:\\\\workspace\\\\demo"]',
          'trust_level = "trusted"',
          ''
        ].join('\n')
      );

      const api = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient: createMockSafeStorageClient(),
        externalTargets
      });

      const claude = await api.saveProfile(createProfileInput({
        displayName: 'Claude Merge',
        provider: 'claude',
        apiBaseUrl: 'https://api.anthropic.com',
        apiKey: 'claude-secret',
        providerConfigText: `${JSON.stringify(
          {
            model: 'claude-sonnet-4.6',
            env: {
              ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-4.1'
            }
          },
          null,
          2
        )}\n`
      }));
      const codex = await api.saveProfile(createProfileInput({
        displayName: 'Codex Merge',
        provider: 'codex',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKey: 'codex-secret',
        providerConfigText: [
          'model = "gpt-5.4"',
          '',
          '[features]',
          'fast_mode = true',
          ''
        ].join('\n')
      }));

      await api.activateProfile({ profileId: claude.profiles.find((profile) => profile.provider === 'claude')!.id });
      await api.activateProfile({ profileId: codex.profiles.find((profile) => profile.provider === 'codex')!.id });

      const settings = JSON.parse(await readFile(externalTargets.claude.settingsFile, 'utf8')) as {
        theme: string;
        model?: string;
        env: Record<string, string>;
      };
      const auth = JSON.parse(await readFile(externalTargets.codex.authFile, 'utf8')) as Record<
        string,
        string
      >;
      const configToml = TOML.parse(await readFile(externalTargets.codex.configFile, 'utf8')) as {
        approval_policy?: string;
        features?: Record<string, boolean>;
        model?: string;
        projects?: Record<string, unknown>;
        model_provider?: string;
        model_providers?: Record<string, Record<string, string | boolean>>;
      };

      expect(settings.theme).toBe('light');
      expect(settings.model).toBe('claude-sonnet-4.6');
      expect(settings.env.EXTRA_FLAG).toBe('keep-me');
      expect(settings.env.ANTHROPIC_DEFAULT_OPUS_MODEL).toBe('claude-opus-4.1');
      expect(settings.env.ANTHROPIC_AUTH_TOKEN).toBe('claude-secret');
      expect(settings.env.ANTHROPIC_API_KEY).toBe('claude-secret');
      expect(auth.refreshToken).toBe('keep-me');
      expect(auth.OPENAI_API_KEY).toBe('codex-secret');
      expect(configToml.approval_policy).toBe('never');
      expect(configToml.model).toBe('gpt-5.4');
      expect(configToml.features?.fast_mode).toBe(true);
      expect(configToml.projects?.['C:\\workspace\\demo']).toBeTruthy();
      expect(configToml.model_provider).toBe('custom');
      expect(configToml.model_providers?.custom?.base_url).toBe('https://api.openai.com/v1');
    });
  });

  it('preserves the previous active profile when activation fails', async () => {
    await withTempDir(async (directory) => {
      const safeStorageClient = createMockSafeStorageClient();
      const externalTargets = createTestExternalTargets(directory);
      const healthyApi = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets
      });

      const initial = await healthyApi.saveProfile(createProfileInput({
        displayName: 'Claude Stable',
        provider: 'claude',
        apiBaseUrl: 'https://api.anthropic.com',
        apiKey: 'claude-secret'
      }));

      const initialId = initial.profiles[0]?.id;
      await healthyApi.activateProfile({ profileId: initialId! });

      const codexSnapshot = await healthyApi.saveProfile(createProfileInput({
        displayName: 'Codex Proxy',
        provider: 'codex',
        apiBaseUrl: 'https://api.openai.com/v1',
        apiKey: 'codex-secret'
      }));

      const codexId = codexSnapshot.profiles.find((profile) => profile.provider === 'codex')?.id;

      const failingApi = createDesktopAppApi({
        userDataDir: directory,
        safeStorageClient,
        externalTargets,
        providerAdapters: {
          codex: new FailingCodexAdapter()
        }
      });

      await expect(
        failingApi.activateProfile({
          profileId: codexId!
        })
      ).rejects.toThrow('Unable to activate Codex Proxy');

      const reloadedState = await failingApi.getAppState();
      expect(reloadedState.activeProfileId).toBe(initialId);
      expect(reloadedState.lastSwitchResult?.status).toBe('failure');
    });
  });
});
