import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const env = {
    ...process.env,
    ELECTRON_MIRROR:
      process.env.ELECTRON_MIRROR ?? 'https://npmmirror.com/mirrors/electron/',
    ELECTRON_BUILDER_BINARIES_MIRROR:
      process.env.ELECTRON_BUILDER_BINARIES_MIRROR ??
      'https://npmmirror.com/mirrors/electron-builder-binaries/'
  };
  delete env.ELECTRON_RUN_AS_NODE;

  await runNpm(['run', 'build'], env);

  const builderCli = join(rootDir, 'node_modules', 'electron-builder', 'cli.js');
  await runCommand(process.execPath, [builderCli, '--win', 'nsis', 'portable'], env);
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
