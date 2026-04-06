import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as TOML from '@iarna/toml';
import { AppError } from '@shared/errors';
import { STORAGE_SCHEMA_VERSION } from '@shared/domain';
import {
  buildDefaultProviderConfigText,
  getDefaultProviderBaseUrl,
  parseProviderConfigText
} from '@shared/provider-config';
import { activatedProviderConfigSchema, providerExportFileSchema } from '@shared/schemas';
import type {
  ActivatedProviderConfig,
  ExternalConfigTargets,
  ProviderApplyResult,
  ProviderExportFile,
  ProviderKind,
  ProviderRuntimeConfig
} from '@shared/domain';
import type { AppPaths } from '../paths';
import type { AtomicTextFile } from '../utils/atomic-file';
import { writeTextFilesAtomic } from '../utils/atomic-file';

interface CodexAuthFile {
  OPENAI_API_KEY?: string;
  [key: string]: unknown;
}

interface ClaudeSettingsFile {
  env?: Record<string, string>;
  [key: string]: unknown;
}

interface ProviderLiveConfig {
  apiBaseUrl: string;
  apiKey: string;
  providerConfigText: string;
}

export interface ProviderAdapter {
  readonly provider: ProviderKind;
  apply(config: ProviderRuntimeConfig, activatedAt: string): Promise<ProviderApplyResult>;
  readLiveConfig(): Promise<ProviderLiveConfig | null>;
}

export class EffectiveConfigWriter {
  constructor(private readonly paths: AppPaths) {}

  async write(
    config: ProviderRuntimeConfig,
    activatedAt: string,
    environment: Record<string, string>,
    providerConfigPath: string,
    externalFiles: AtomicTextFile[]
  ): Promise<ProviderApplyResult> {
    const internalProviderExportPath = join(this.paths.providerConfigDir, `${config.provider}.json`);

    const providerPayload: ProviderExportFile = providerExportFileSchema.parse({
      schemaVersion: STORAGE_SCHEMA_VERSION,
      profileId: config.profileId,
      provider: config.provider,
      exportedAt: activatedAt,
      endpoint: config.apiBaseUrl,
      environment
    });

    const effectivePayload: ActivatedProviderConfig = activatedProviderConfigSchema.parse({
      schemaVersion: STORAGE_SCHEMA_VERSION,
      profileId: config.profileId,
      displayName: config.displayName,
      provider: config.provider,
      apiBaseUrl: config.apiBaseUrl,
      apiKey: config.apiKey,
      activatedAt,
      providerConfigPath
    });

    await writeTextFilesAtomic([
      ...externalFiles,
      {
        path: internalProviderExportPath,
        contents: `${JSON.stringify(providerPayload, null, 2)}\n`
      },
      {
        path: this.paths.effectiveConfigFile,
        contents: `${JSON.stringify(effectivePayload, null, 2)}\n`
      }
    ]);

    return {
      effectiveConfigPath: this.paths.effectiveConfigFile,
      providerConfigPath,
      syncedPaths: [internalProviderExportPath, providerConfigPath]
    };
  }
}

class ClaudeProviderAdapter implements ProviderAdapter {
  readonly provider = 'claude' as const;

  constructor(
    private readonly writer: EffectiveConfigWriter,
    private readonly targets: ExternalConfigTargets
  ) {}

  async apply(config: ProviderRuntimeConfig, activatedAt: string): Promise<ProviderApplyResult> {
    this.assertProvider(config.provider);

    const liveSettings = await readJsonOrDefault<ClaudeSettingsFile>(this.targets.claude.settingsFile, {});
    const profileSettings = parseProviderConfigText(
      this.provider,
      config.providerConfigText,
      config.apiBaseUrl
    ) as ClaudeSettingsFile;
    const settings = mergeRecords(liveSettings, profileSettings) as ClaudeSettingsFile;
    const env = settings.env && isRecord(settings.env) ? { ...settings.env } : {};

    env.ANTHROPIC_AUTH_TOKEN = config.apiKey;
    env.ANTHROPIC_API_KEY = config.apiKey;
    env.ANTHROPIC_BASE_URL = config.apiBaseUrl;

    const externalFiles: AtomicTextFile[] = [
      {
        path: this.targets.claude.settingsFile,
        contents: `${JSON.stringify(
          {
            ...settings,
            env
          },
          null,
          2
        )}\n`
      }
    ];

    const applyResult = await this.writer.write(
      config,
      activatedAt,
      {
        ANTHROPIC_AUTH_TOKEN: config.apiKey,
        ANTHROPIC_API_KEY: config.apiKey,
        ANTHROPIC_BASE_URL: config.apiBaseUrl
      },
      this.targets.claude.settingsFile,
      externalFiles
    );

    return {
      ...applyResult,
      syncedPaths: uniquePaths(this.targets.claude.settingsFile, ...applyResult.syncedPaths)
    };
  }

  async readLiveConfig(): Promise<ProviderLiveConfig | null> {
    const rawSettings = await readTextOrNull(this.targets.claude.settingsFile);
    const settings =
      rawSettings === null
        ? ({} as ClaudeSettingsFile)
        : (JSON.parse(rawSettings) as ClaudeSettingsFile);
    const env = settings.env && isRecord(settings.env) ? settings.env : null;
    const apiKey = readString(env?.ANTHROPIC_AUTH_TOKEN) ?? readString(env?.ANTHROPIC_API_KEY);

    if (!apiKey) {
      return null;
    }

    const apiBaseUrl = readString(env?.ANTHROPIC_BASE_URL) ?? getDefaultProviderBaseUrl(this.provider);

    return {
      apiBaseUrl,
      apiKey,
      providerConfigText: rawSettings ?? buildDefaultProviderConfigText(this.provider, apiBaseUrl)
    };
  }

  private assertProvider(provider: ProviderKind): void {
    if (provider !== this.provider) {
      throw new AppError('switch_failed', 'The Claude adapter received an invalid provider.');
    }
  }
}

class CodexProviderAdapter implements ProviderAdapter {
  readonly provider = 'codex' as const;

  constructor(
    private readonly writer: EffectiveConfigWriter,
    private readonly targets: ExternalConfigTargets
  ) {}

  async apply(config: ProviderRuntimeConfig, activatedAt: string): Promise<ProviderApplyResult> {
    this.assertProvider(config.provider);

    const auth = await readJsonOrDefault<CodexAuthFile>(this.targets.codex.authFile, {});
    auth.OPENAI_API_KEY = config.apiKey;

    const liveToml = await readTomlOrDefault(this.targets.codex.configFile, {});
    const profileToml = parseProviderConfigText(
      this.provider,
      config.providerConfigText,
      config.apiBaseUrl
    );
    const parsedToml = mergeRecords(liveToml, profileToml);
    const modelProviders = isRecord(parsedToml.model_providers) ? { ...parsedToml.model_providers } : {};
    const customProvider = isRecord(modelProviders.custom) ? { ...modelProviders.custom } : {};

    parsedToml.model_provider = 'custom';
    parsedToml.model_providers = {
      ...modelProviders,
      custom: {
        ...customProvider,
        name: 'custom',
        wire_api: 'responses',
        requires_openai_auth: true,
        base_url: config.apiBaseUrl
      }
    };

    const externalFiles: AtomicTextFile[] = [
      {
        path: this.targets.codex.authFile,
        contents: `${JSON.stringify(auth, null, 2)}\n`
      },
      {
        path: this.targets.codex.configFile,
        contents: `${TOML.stringify(parsedToml as TOML.JsonMap)}\n`
      }
    ];

    const applyResult = await this.writer.write(
      config,
      activatedAt,
      {
        OPENAI_API_KEY: config.apiKey,
        OPENAI_BASE_URL: config.apiBaseUrl
      },
      this.targets.codex.configFile,
      externalFiles
    );

    return {
      ...applyResult,
      syncedPaths: uniquePaths(
        this.targets.codex.authFile,
        this.targets.codex.configFile,
        ...applyResult.syncedPaths
      )
    };
  }

  async readLiveConfig(): Promise<ProviderLiveConfig | null> {
    const auth = await readJsonOrDefault<CodexAuthFile>(this.targets.codex.authFile, {});
    const apiKey = readString(auth.OPENAI_API_KEY);

    if (!apiKey) {
      return null;
    }

    const rawToml = await readTextOrNull(this.targets.codex.configFile);
    const parsedToml =
      rawToml === null ? {} : (TOML.parse(rawToml) as Record<string, unknown>);
    const modelProviders = isRecord(parsedToml.model_providers) ? parsedToml.model_providers : null;
    const customProvider = modelProviders && isRecord(modelProviders.custom) ? modelProviders.custom : null;
    const apiBaseUrl =
      readString(customProvider?.base_url) ?? getDefaultProviderBaseUrl(this.provider);

    return {
      apiBaseUrl,
      apiKey,
      providerConfigText: rawToml ?? buildDefaultProviderConfigText(this.provider, apiBaseUrl)
    };
  }

  private assertProvider(provider: ProviderKind): void {
    if (provider !== this.provider) {
      throw new AppError('switch_failed', 'The Codex adapter received an invalid provider.');
    }
  }
}

export type ProviderAdapterMap = Record<ProviderKind, ProviderAdapter>;

export function createProviderAdapters(
  paths: AppPaths,
  targets: ExternalConfigTargets,
  overrides: Partial<ProviderAdapterMap> = {}
): ProviderAdapterMap {
  const writer = new EffectiveConfigWriter(paths);

  return {
    claude: overrides.claude ?? new ClaudeProviderAdapter(writer, targets),
    codex: overrides.codex ?? new CodexProviderAdapter(writer, targets)
  };
}

async function readJsonOrDefault<T extends Record<string, unknown>>(
  filePath: string,
  fallback: T
): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (error) {
    if (isMissingFileError(error)) {
      return { ...fallback };
    }

    throw error;
  }
}

async function readTomlOrDefault(
  filePath: string,
  fallback: Record<string, unknown>
): Promise<Record<string, unknown>> {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = TOML.parse(raw);
    return isRecord(parsed) ? parsed : { ...fallback };
  } catch (error) {
    if (isMissingFileError(error)) {
      return { ...fallback };
    }

    throw error;
  }
}

async function readTextOrNull(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }
}

function mergeRecords(
  base: Record<string, unknown>,
  overlay: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const [key, value] of Object.entries(overlay)) {
    const current = result[key];

    if (isRecord(current) && isRecord(value)) {
      result[key] = mergeRecords(current, value);
      continue;
    }

    result[key] = cloneValue(value);
  }

  return result;
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => cloneValue(item));
  }

  if (isRecord(value)) {
    return mergeRecords({}, value);
  }

  return value;
}

function uniquePaths(...paths: string[]): string[] {
  return [...new Set(paths)];
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
