import { describe, expect, it } from 'vitest';
import { buildDefaultProviderConfigText } from '@shared/provider-config';
import {
  activateProfileCommandSchema,
  providerProfileInputSchema
} from '@shared/schemas';

describe('providerProfileInputSchema', () => {
  it('accepts a complete HTTPS profile', () => {
    const parsed = providerProfileInputSchema.safeParse({
      displayName: 'Claude Primary',
      provider: 'claude',
      apiBaseUrl: 'https://api.example.com/v1',
      apiKey: 'secret-key',
      providerConfigText: buildDefaultProviderConfigText('claude', 'https://api.example.com/v1')
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects non-HTTPS endpoints', () => {
    const parsed = providerProfileInputSchema.safeParse({
      displayName: 'Codex Local',
      provider: 'codex',
      apiBaseUrl: 'http://localhost:8080',
      apiKey: 'secret-key',
      providerConfigText: buildDefaultProviderConfigText('codex', 'https://api.openai.com/v1')
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects invalid Claude JSON config text', () => {
    const parsed = providerProfileInputSchema.safeParse({
      displayName: 'Claude Broken',
      provider: 'claude',
      apiBaseUrl: 'https://api.example.com',
      apiKey: 'secret-key',
      providerConfigText: '{broken json}'
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects invalid Codex TOML config text', () => {
    const parsed = providerProfileInputSchema.safeParse({
      displayName: 'Codex Broken',
      provider: 'codex',
      apiBaseUrl: 'https://api.example.com/v1',
      apiKey: 'secret-key',
      providerConfigText: '[[['
    });

    expect(parsed.success).toBe(false);
  });
});

describe('activateProfileCommandSchema', () => {
  it('requires a UUID profile id', () => {
    const parsed = activateProfileCommandSchema.safeParse({
      profileId: 'not-a-uuid'
    });

    expect(parsed.success).toBe(false);
  });
});
