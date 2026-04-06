import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ExternalConfigTargets } from '@shared/domain';

export function createExternalConfigTargets(homeDirectory = homedir()): ExternalConfigTargets {
  const codexRoot = join(homeDirectory, '.codex');
  const claudeRoot = join(homeDirectory, '.claude');

  return {
    codex: {
      rootDir: codexRoot,
      authFile: join(codexRoot, 'auth.json'),
      configFile: join(codexRoot, 'config.toml')
    },
    claude: {
      rootDir: claudeRoot,
      settingsFile: join(claudeRoot, 'settings.json')
    }
  };
}
