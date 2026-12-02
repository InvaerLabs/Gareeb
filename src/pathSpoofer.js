/**
 * @fileoverview Core process-path spoofing engine for Gareeb.
 * Creates mirrored game directories inside ~/.gareeb/temp_env/, copies and
 * renames lightweight idle binaries (dummy.exe / dummy_linux), spawns target
 * processes, and cleans up temporary artifacts on exit.
 *
 * @copyright 2026 Invaer Labs
 * @license Apache-2.0
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const GAREEB_DIR = path.join(os.homedir(), '.gareeb');
const TEMP_ENV_DIR = path.join(GAREEB_DIR, 'temp_env');
const ASSETS_DIR = path.join(__dirname, '..', 'assets');

function getDummyBinarySource() {
  const platform = process.platform;
  if (platform === 'win32') {
    return path.join(ASSETS_DIR, 'dummy.exe');
  }
  if (platform === 'linux') {
    return path.join(ASSETS_DIR, 'dummy_linux');
  }
  throw new Error(`Unsupported OS: ${platform}. Only Windows and Linux are supported.`);
}

function cleanupTempEnv() {
  try {
    if (fs.existsSync(TEMP_ENV_DIR)) {
      fs.rmSync(TEMP_ENV_DIR, { recursive: true, force: true });
    }
  } catch (err) {
    // Ignore cleanup errors if OS briefly holds a file lock
  }
}

function startFakeProcess(gameData) {
  if (!gameData || (!gameData.executable && !gameData.osExecutables)) {
    throw new Error('Invalid game configuration: missing executable metadata.');
  }

  const dummySource = getDummyBinarySource();
  if (!fs.existsSync(dummySource)) {
    throw new Error(`Dummy binary not found at: ${dummySource}`);
  }

  // Prefer OS-specific executable metadata if available, otherwise fallback
  const osOverride = gameData.osExecutables?.[process.platform];
  const executable = osOverride?.executable || gameData.executable;
  const relativePath = osOverride?.relativePath ?? (gameData.relativePath || '');
  const gameArgs = gameData.arguments || [];

  // Clean previous environment and create fresh mirrored directory
  cleanupTempEnv();

  const targetDir = relativePath
    ? path.join(TEMP_ENV_DIR, ...relativePath.split(/[\\/]+/).filter(Boolean))
    : TEMP_ENV_DIR;

  fs.mkdirSync(targetDir, { recursive: true });

  const targetExePath = path.join(targetDir, executable);
  fs.copyFileSync(dummySource, targetExePath);

  if (process.platform !== 'win32') {
    fs.chmodSync(targetExePath, 0o755);
  }

  const child = spawn(targetExePath, gameArgs, {
    cwd: targetDir,
    detached: false,
    stdio: 'ignore'
  });

  child.on('error', (err) => {
    console.error(`[!] Spoofed process error: ${err.message}`);
  });

  return {
    pid: child.pid,
    exePath: targetExePath,
    os: process.platform
  };
}

function stopFakeProcess(pid) {
  if (!pid) return;
  try {
    process.kill(pid, 'SIGTERM');
  } catch (err) {
    // Process may have already exited
  }
}

module.exports = {
  GAREEB_DIR,
  TEMP_ENV_DIR,
  startFakeProcess,
  stopFakeProcess,
  cleanupTempEnv
};