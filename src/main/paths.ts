import { join } from 'node:path';

export interface AppPaths {
  rootDir: string;
  storageDir: string;
  runtimeDir: string;
  metadataFile: string;
  preferencesFile: string;
  secretVaultFile: string;
  effectiveConfigFile: string;
  providerConfigDir: string;
}

export function createAppPaths(userDataDir: string): AppPaths {
  const rootDir = join(userDataDir, 'cc-switch');
  const storageDir = join(rootDir, 'storage');
  const runtimeDir = join(rootDir, 'runtime');

  return {
    rootDir,
    storageDir,
    runtimeDir,
    metadataFile: join(storageDir, 'profiles.json'),
    preferencesFile: join(storageDir, 'preferences.json'),
    secretVaultFile: join(storageDir, 'secrets.vault.json'),
    effectiveConfigFile: join(runtimeDir, 'effective-config.json'),
    providerConfigDir: join(runtimeDir, 'providers')
  };
}
