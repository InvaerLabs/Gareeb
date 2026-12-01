/**
 * @fileoverview Core process-path spoofing engine for Gareeb.
 * Creates mirrored game directories inside temp_env/, copies and renames
 * lightweight idle binaries (dummy.exe / dummy_linux), spawns target
 * processes, and cleans up temporary artifacts on exit.
 *
 * @copyright 2026 Invaer Labs
 * @license Apache-2.0
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const TEMP_ENV_DIR = path.join(ROOT_DIR, 'temp_env');

function normalizeExeName(fileName) {
  if (!fileName || typeof fileName !== 'string') {
    throw new Error('Invalid executable name in game database.');
  }
  const trimmed = fileName.trim();
  return trimmed.toLowerCase().endsWith('.exe') ? trimmed : `${trimmed}.exe`;
}

function getDummyBinaryInfo() {
  const platform = process.platform;

  if (platform === 'win32') {
    return {
      os: 'windows',
      sourcePath: path.join(ROOT_DIR, 'assets', 'dummy.exe'),
      needsChmod: false
    };
  }

  if (platform === 'linux') {
    return {
      os: 'linux',
      sourcePath: path.join(ROOT_DIR, 'assets', 'dummy_linux'),
      needsChmod: true
    };
  }

  throw new Error(`Unsupported platform: ${platform}`);
}

function startFakeProcess(gameData) {
  const binaryInfo = getDummyBinaryInfo();

  if (!fs.existsSync(binaryInfo.sourcePath)) {
    throw new Error(
      `Dummy binary for ${binaryInfo.os} not found at: ${binaryInfo.sourcePath}`
    );
  }

  const exeName = normalizeExeName(gameData.executable);
  const relativePath = gameData.relativePath || '';
  const targetDir = path.join(TEMP_ENV_DIR, relativePath);
  const targetExePath = path.join(targetDir, exeName);

  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(binaryInfo.sourcePath, targetExePath);

  if (binaryInfo.needsChmod) {
    fs.chmodSync(targetExePath, 0o755);
  }

  const child = spawn(targetExePath, gameData.arguments || [], {
    detached: true,
    stdio: 'inherit',
    cwd: targetDir
  });

  child.unref();

  return {
    os: binaryInfo.os,
    pid: child.pid,
    exeName,
    exePath: targetExePath,
    envDir: TEMP_ENV_DIR
  };
}

function stopFakeProcess(pid) {
  if (!pid) return;
  try {
    process.kill(pid);
    console.log(`\n[+] Stopped process with PID: ${pid}`);
  } catch (err) {
    if (err.code !== 'ESRCH') {
      console.error(`[!] Failed to stop PID ${pid}:`, err.message);
    }
  }
}

function cleanupTempEnv() {
  try {
    if (fs.existsSync(TEMP_ENV_DIR)) {
      fs.rmSync(TEMP_ENV_DIR, { recursive: true, force: true });
      console.log('[+] Cleaned up temp_env directory.');
    }
  } catch (err) {
    console.error('[!] Failed to clean up temp_env:', err.message);
  }
}

module.exports = {
  normalizeExeName,
  getDummyBinaryInfo,
  startFakeProcess,
  stopFakeProcess,
  cleanupTempEnv
};