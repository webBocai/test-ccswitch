import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface AtomicJsonFile {
  path: string;
  data: unknown;
}

export interface AtomicTextFile {
  path: string;
  contents: string;
}

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function readJsonFile<T>(targetPath: string): Promise<T | null> {
  try {
    const raw = await readFile(targetPath, 'utf8');
    return JSON.parse(raw) as T;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

export async function writeJsonAtomic(targetPath: string, data: unknown): Promise<void> {
  await writeTextAtomic(targetPath, `${JSON.stringify(data, null, 2)}\n`);
}

export async function writeJsonFilesAtomic(files: AtomicJsonFile[]): Promise<void> {
  await writeFilesAtomic(
    files.map((file) => ({
      path: file.path,
      contents: `${JSON.stringify(file.data, null, 2)}\n`
    }))
  );
}

export async function writeTextFilesAtomic(files: AtomicTextFile[]): Promise<void> {
  await writeFilesAtomic(files);
}

async function writeTextAtomic(targetPath: string, contents: string): Promise<void> {
  await writeFilesAtomic([{ path: targetPath, contents }]);
}

async function writeFilesAtomic(files: Array<{ path: string; contents: string }>): Promise<void> {
  const temporaryFiles = new Map<string, string>();
  const backupFiles = new Map<string, string>();
  const committedTargets: string[] = [];
  let succeeded = false;

  try {
    for (const file of files) {
      await mkdir(dirname(file.path), { recursive: true });
      const temporaryPath = `${file.path}.${randomUUID()}.tmp`;
      temporaryFiles.set(file.path, temporaryPath);
      await writeFile(temporaryPath, file.contents, 'utf8');
    }

    for (const file of files) {
      if (await pathExists(file.path)) {
        const backupPath = `${file.path}.${randomUUID()}.bak`;
        backupFiles.set(file.path, backupPath);
        await rename(file.path, backupPath);
      }
    }

    for (const file of files) {
      const temporaryPath = temporaryFiles.get(file.path);

      if (!temporaryPath) {
        throw new Error(`Temporary file missing for ${file.path}`);
      }

      await rename(temporaryPath, file.path);
      committedTargets.push(file.path);
    }

    succeeded = true;
  } catch (error) {
    for (const targetPath of [...committedTargets].reverse()) {
      if (await pathExists(targetPath)) {
        await rm(targetPath, { force: true });
      }
    }

    for (const file of [...files].reverse()) {
      const backupPath = backupFiles.get(file.path);

      if (backupPath && (await pathExists(backupPath)) && !(await pathExists(file.path))) {
        await rename(backupPath, file.path);
      }
    }

    throw error;
  } finally {
    for (const temporaryPath of temporaryFiles.values()) {
      if (await pathExists(temporaryPath)) {
        await rm(temporaryPath, { force: true });
      }
    }

    if (succeeded) {
      for (const backupPath of backupFiles.values()) {
        if (await pathExists(backupPath)) {
          await rm(backupPath, { force: true });
        }
      }
    }
  }
}
