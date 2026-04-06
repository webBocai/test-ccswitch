import { z } from 'zod';
import { STORAGE_SCHEMA_VERSION, SUPPORTED_PROVIDERS } from './domain';
import { APP_LOCALES } from './locale';
import { normalizeProviderConfigText, parseProviderConfigText } from './provider-config';
import type { FieldErrors, ProviderProfileInput } from './domain';

const httpsUrlSchema = z.string().trim().superRefine((value, context) => {
  if (!value) {
    context.addIssue({
      code: 'custom',
      message: 'API base URL is required.'
    });
    return;
  }

  try {
    const parsed = new URL(value);

    if (parsed.protocol !== 'https:') {
      context.addIssue({
        code: 'custom',
        message: 'API base URL must use HTTPS.'
      });
    }
  } catch {
    context.addIssue({
      code: 'custom',
      message: 'API base URL must be a valid absolute URL.'
    });
  }
});

export const providerKindSchema = z.enum(SUPPORTED_PROVIDERS);
export const appLocaleSchema = z.enum(APP_LOCALES);

export const providerProfileInputSchema = z
  .object({
    id: z.uuid().optional(),
    displayName: z
      .string()
      .trim()
      .min(1, 'Display name is required.')
      .max(64, 'Display name must be 64 characters or fewer.'),
    provider: providerKindSchema,
    apiBaseUrl: httpsUrlSchema,
    apiKey: z
      .string()
      .trim()
      .min(1, 'API key is required.')
      .max(4096, 'API key is unexpectedly long.'),
    providerConfigText: z
      .string()
      .min(1, 'Provider configuration is required.')
  })
  .superRefine((value, context) => {
    try {
      parseProviderConfigText(value.provider, value.providerConfigText, value.apiBaseUrl);
    } catch (error) {
      context.addIssue({
        code: 'custom',
        path: ['providerConfigText'],
        message:
          error instanceof Error
            ? error.message
            : 'The provider configuration could not be parsed.'
      });
    }
  });

export const providerProfileSchema = z
  .object({
    id: z.uuid(),
    displayName: z.string().trim().min(1),
    provider: providerKindSchema,
    apiBaseUrl: httpsUrlSchema,
    secretRef: z.string().trim().min(1),
    providerConfigText: z.string().min(1).optional(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime()
  })
  .transform((profile) => ({
    ...profile,
    providerConfigText: normalizeProviderConfigText(
      profile.provider,
      profile.providerConfigText ?? '',
      profile.apiBaseUrl
    )
  }));

export const activateProfileCommandSchema = z.object({
  profileId: z.uuid('Profile ID must be a valid UUID.')
});

export const profileDraftCommandSchema = z.object({
  profileId: z.uuid('Profile ID must be a valid UUID.')
});

export const importLocalProfilesCommandSchema = z.object({
  provider: providerKindSchema.optional()
});

export const appPreferencesSchema = z.object({
  locale: appLocaleSchema
});

export const setLocaleCommandSchema = z.object({
  locale: appLocaleSchema
});

export const deleteProfileCommandSchema = z.object({
  profileId: z.uuid('Profile ID must be a valid UUID.')
});

export const switchResultSchema = z.object({
  status: z.enum(['success', 'failure']),
  profileId: z.uuid(),
  displayName: z.string().trim().min(1),
  provider: providerKindSchema,
  timestamp: z.iso.datetime(),
  message: z.string().optional(),
  effectiveConfigPath: z.string().optional(),
  providerConfigPath: z.string().optional()
});

export const storedMetadataStateSchema = z.object({
  schemaVersion: z.literal(STORAGE_SCHEMA_VERSION),
  activeProfileId: z.uuid().nullable(),
  lastSwitchResult: switchResultSchema.nullable(),
  profiles: z.array(providerProfileSchema)
});

export const storedSecretVaultSchema = z.object({
  schemaVersion: z.literal(STORAGE_SCHEMA_VERSION),
  entries: z.record(z.string(), z.string())
});

export const providerExportFileSchema = z.object({
  schemaVersion: z.literal(STORAGE_SCHEMA_VERSION),
  profileId: z.uuid(),
  provider: providerKindSchema,
  exportedAt: z.iso.datetime(),
  endpoint: httpsUrlSchema,
  environment: z.record(z.string(), z.string())
});

export const activatedProviderConfigSchema = z.object({
  schemaVersion: z.literal(STORAGE_SCHEMA_VERSION),
  profileId: z.uuid(),
  displayName: z.string().trim().min(1),
  provider: providerKindSchema,
  apiBaseUrl: httpsUrlSchema,
  apiKey: z.string().trim().min(1),
  activatedAt: z.iso.datetime(),
  providerConfigPath: z.string().trim().min(1)
});

export function normalizeProfileInput(input: ProviderProfileInput): ProviderProfileInput {
  return {
    ...input,
    displayName: input.displayName.trim(),
    apiBaseUrl: input.apiBaseUrl.trim().replace(/\/+$/, ''),
    apiKey: input.apiKey.trim(),
    providerConfigText: normalizeProviderConfigText(
      input.provider,
      input.providerConfigText,
      input.apiBaseUrl.trim().replace(/\/+$/, '')
    )
  };
}

export function getFieldErrors(error: z.ZodError): FieldErrors {
  const flattened = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  const entries = Object.entries(flattened)
    .filter(([, messages]) => Array.isArray(messages) && messages.length > 0)
    .map(([field, messages]) => [field, messages?.[0] ?? 'Invalid value.']);

  return Object.fromEntries(entries) as FieldErrors;
}
