export interface SafeStorageClient {
  isEncryptionAvailable(): boolean;
  encryptString(value: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export interface ElectronSafeStorageLike {
  isEncryptionAvailable(): boolean;
  encryptString(value: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export function createElectronSafeStorageClient(
  safeStorage: ElectronSafeStorageLike
): SafeStorageClient {
  return {
    isEncryptionAvailable: () => safeStorage.isEncryptionAvailable(),
    encryptString: (value) => safeStorage.encryptString(value),
    decryptString: (encrypted) => safeStorage.decryptString(encrypted)
  };
}

export function createMockSafeStorageClient(): SafeStorageClient {
  return {
    isEncryptionAvailable: () => true,
    encryptString: (value) => Buffer.from(`mock:${value}`, 'utf8'),
    decryptString: (encrypted) => encrypted.toString('utf8').replace(/^mock:/, '')
  };
}
