import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;

  const shouldSkipBuild = process.argv.includes('--skip-build');

  if (!shouldSkipBuild) {
    await runNpm(['run', 'build'], env);
  }

  const electronBinary = resolveElectronBinary(rootDir);
  await runCommand(electronBinary, ['.'], env);
}

function resolveElectronBinary(root) {
  if (process.platform === 'win32') {
    return join(root, 'node_modules', 'electron', 'dist', 'electron.exe');
  }

  if (process.platform === 'darwin') {
    return join(
      root,
      'node_modules',
      'electron',
      'dist',
      'Electron.app',
      'Contents',
      'MacOS',
      'Electron'
    );
  }

  return join(root, 'node_modules', 'electron', 'dist', 'electron');
}

function resolveNpmInvocation() {
  if (process.env.npm_execpath) {
    return {
      command: process.execPath,
      prefixArgs: [process.env.npm_execpath]
    };
  }

  return {
    command: process.platform === 'win32' ? 'npm.cmd' : 'npm',
    prefixArgs: []
  };
}

async function runNpm(args, env) {
  const npm = resolveNpmInvocation();
  await runCommand(npm.command, [...npm.prefixArgs, ...args], env);
}

async function runCommand(command, args, env) {
  if (!existsSync(command) && command.includes('node_modules')) {
    throw new Error(`Required executable not found: ${command}`);
  }

  await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd: rootDir,
      env,
      stdio: 'inherit'
    });

    child.on('error', rejectPromise);
    child.on('exit', (code) => {
      if (code === 0) {
        resolvePromise(undefined);
        return;
      }

      rejectPromise(new Error(`Command failed: ${command} ${args.join(' ')} (${code ?? 'null'})`));
    });
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
