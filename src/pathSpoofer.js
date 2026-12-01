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

const USER_DATA_DIR = path.join(os.homedir(), '.gareeb');
const TEMP_ENV_DIR = path.join(USER_DATA_DIR, 'temp_env');
const ASSETS_DIR = path.join(__dirname, '..', 'assets');

function normalizeExeName(rawName) {
  const trimmed = rawName.trim();
  if (process.platform === 'win32' && !trimmed.toLowerCase().endsWith('.exe')) {
    return `${trimmed}.exe`;
  }
  return trimmed;
}

function getDummyBinaryPath() {
  const isWin = process.platform === 'win32';
  const dummyFile = isWin ? 'dummy.exe' : 'dummy_linux';
  const fullPath = path.join(ASSETS_DIR, dummyFile);

  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing dummy binary at ${fullPath}`);
  }

  return fullPath;
}

function startFakeProcess(gameData) {
  const { executable, relativePath = '', arguments: gameArgs = [] } = gameData;

  if (!executable) {
    throw new Error('Target executable name is missing.');
  }

  const targetDir = relativePath
    ? path.join(TEMP_ENV_DIR, relativePath)
    : TEMP_ENV_DIR;

  fs.mkdirSync(targetDir, { recursive: true });

  const targetExePath = path.join(targetDir, executable);
  const dummySourcePath = getDummyBinaryPath();

  fs.copyFileSync(dummySourcePath, targetExePath);

  if (process.platform !== 'win32') {
    fs.chmodSync(targetExePath, 0o755);
  }

  const child = spawn(targetExePath, gameArgs, {
    cwd: targetDir,
    detached: false,
    stdio: 'ignore'
  });

  if (!child.pid) {
    throw new Error(`Failed to spawn spoofed process for ${executable}`);
  }

  return {
    os: process.platform,
    exePath: targetExePath,
    pid: child.pid
  };
}

function stopFakeProcess(pid) {
  if (!pid) return;

  try {
    process.kill(pid, 'SIGTERM');
  } catch (_) {
    // Process already exited
  }
}

function cleanupTempEnv() {
  try {
    if (fs.existsSync(TEMP_ENV_DIR)) {
      fs.rmSync(TEMP_ENV_DIR, { recursive: true, force: true });
      console.log('[+] Cleaned up ~/.gareeb/temp_env successfully.');
    }
  } catch (err) {
    console.warn(`[!] Warning: Could not fully clean up temp_env: ${err.message}`);
  }
}

module.exports = {
  startFakeProcess,
  stopFakeProcess,
  cleanupTempEnv,
  normalizeExeName
};