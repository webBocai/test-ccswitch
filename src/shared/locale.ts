export const APP_LOCALES = ['zh-CN', 'en-US'] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

export interface AppPreferences {
  locale: AppLocale;
}

export interface SetLocaleCommand {
  locale: AppLocale;
}

export function normalizeAppLocale(value: string | null | undefined): AppLocale {
  return value === 'en-US' ? 'en-US' : 'zh-CN';
}
