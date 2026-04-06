import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PreferencesRepository } from '@main/repositories/preferences-repository';
import { withTempDir } from '../helpers/temp-dir';

describe('PreferencesRepository', () => {
  it('initializes default locale and persists updates', async () => {
    await withTempDir(async (directory) => {
      const repository = new PreferencesRepository(join(directory, 'preferences.json'));

      const initial = await repository.read();
      expect(initial).toEqual({
        locale: 'zh-CN'
      });

      await repository.setLocale('en-US');

      const reloaded = await repository.read();
      expect(reloaded).toEqual({
        locale: 'en-US'
      });
    });
  });
});
