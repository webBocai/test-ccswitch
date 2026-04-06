import * as TOML from '@iarna/toml';
import type { ProviderKind } from './domain';

export type ProviderConfigFormat = 'json' | 'toml';

const DEFAULT_PROVIDER_BASE_URLS: Record<ProviderKind, string> = {
  claude: 'https://api.anthropic.com',
  codex: 'https://api.openai.com/v1'
};

export function getDefaultProviderBaseUrl(provider: ProviderKind): string {
  return DEFAULT_PROVIDER_BASE_URLS[provider];
}

export function getProviderConfigFormat(provider: ProviderKind): ProviderConfigFormat {
  return provider === 'claude' ? 'json' : 'toml';
}

export function buildDefaultProviderConfigText(
  provider: ProviderKind,
  apiBaseUrl = getDefaultProviderBaseUrl(provider)
): string {
  return stringifyProviderConfigText(provider, createDefaultProviderConfig(provider, apiBaseUrl));
}

export function normalizeProviderConfigText(
  provider: ProviderKind,
  text: string,
  apiBaseUrl = getDefaultProviderBaseUrl(provider)
): string {
  return stringifyProviderConfigText(provider, parseProviderConfigText(provider, text, apiBaseUrl));
}

export function parseProviderConfigText(
  provider: ProviderKind,
  text: string,
  apiBaseUrl = getDefaultProviderBaseUrl(provider)
): Record<string, unknown> {
  const trimmed = text.trim();

  if (!trimmed) {
    return createDefaultProviderConfig(provider, apiBaseUrl);
  }

  if (provider === 'claude') {
    try {
      const parsed = JSON.parse(trimmed);

      if (!isRecord(parsed)) {
        throw new Error('Claude JSON must be an object.');
      }

      return parsed;
    } catch (error) {
      throw new Error(
        error instanceof Error ? error.message : 'Claude JSON configuration is invalid.',
        {
          cause: error
        }
      );
    }
  }

  try {
    const parsed = TOML.parse(trimmed);

    if (!isRecord(parsed)) {
      throw new Error('Codex TOML must be a table.');
    }

    return parsed;
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : 'Codex TOML configuration is invalid.',
      {
        cause: error
      }
    );
  }
}

export function stringifyProviderConfigText(
  provider: ProviderKind,
  config: Record<string, unknown>
): string {
  if (!isRecord(config)) {
    throw new Error('Provider configuration must be an object.');
  }

  if (provider === 'claude') {
    return `${JSON.stringify(config, null, 2)}\n`;
  }

  return `${TOML.stringify(config as TOML.JsonMap)}\n`;
}

function createDefaultProviderConfig(
  provider: ProviderKind,
  apiBaseUrl: string
): Record<string, unknown> {
  if (provider === 'claude') {
    return {
      env: {
        ANTHROPIC_BASE_URL: apiBaseUrl
      }
    };
  }

  return {
    model_provider: 'custom',
    model_providers: {
      custom: {
        name: 'custom',
        wire_api: 'responses',
        requires_openai_auth: true,
        base_url: apiBaseUrl
      }
    }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
