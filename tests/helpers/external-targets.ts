import { join } from 'node:path';
import { createExternalConfigTargets } from '@main/external-targets';

export function createTestExternalTargets(rootDirectory: string) {
  return createExternalConfigTargets(join(rootDirectory, 'home'));
}
