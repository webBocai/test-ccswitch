import { appPreferencesSchema } from '@shared/schemas';
import type { AppLocale, AppPreferences } from '@shared/locale';
import { normalizeAppLocale } from '@shared/locale';
import { readJsonFile, writeJsonAtomic } from '../utils/atomic-file';

const DEFAULT_PREFERENCES: AppPreferences = {
  locale: 'zh-CN'
};

export class PreferencesRepository {
  constructor(private readonly preferencesFilePath: string) {}

  async read(): Promise<AppPreferences> {
    const raw = await readJsonFile<Partial<AppPreferences>>(this.preferencesFilePath);

    if (!raw) {
      await writeJsonAtomic(this.preferencesFilePath, DEFAULT_PREFERENCES);
      return { ...DEFAULT_PREFERENCES };
    }

    return appPreferencesSchema.parse({
      locale: normalizeAppLocale(raw.locale)
    });
  }

  async write(nextPreferences: AppPreferences): Promise<AppPreferences> {
    const parsed = appPreferencesSchema.parse(nextPreferences);
    await writeJsonAtomic(this.preferencesFilePath, parsed);
    return parsed;
  }

  async getLocale(): Promise<AppLocale> {
    const preferences = await this.read();
    return preferences.locale;
  }

  async setLocale(locale: AppLocale): Promise<AppLocale> {
    const preferences = await this.write({ locale });
    return preferences.locale;
  }
}
