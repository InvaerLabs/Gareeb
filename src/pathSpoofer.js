/**
 * ============================================================================
 * @fileoverview Core Process-Path Spoofing Engine for Gareeb (গরীব ইঞ্জিন)
 * ============================================================================
 *
 * Welcome, open-source explorer! 👋
 *
 * What does this module actually do?
 * Many desktop apps (like Discord) detect whether you are playing a specific
 * game by scanning active OS processes and verifying their executable file
 * names and directory structures.
 *
 * Instead of downloading a 100 GB AAA title on a potato PC with zero budget,
 * this engine pulls off a classic "Gareeb" trick:
 *   1. Creates a temporary, mirrored folder hierarchy inside `~/.gareeb/temp_env/`
 *      matching the real game's expected directory structure.
 *   2. Copies a tiny, lightweight, zero-CPU idle binary (`dummy.exe` on Windows
 *      or `dummy_linux` on Linux) from the local `assets/` directory.
 *   3. Renames that dummy binary to match the target game's real executable.
 *   4. Spawns the renamed idle binary as a child process so the OS process
 *      table proudly reports that you are "playing" the game.
 *   5. Wipes out all temporary folders and files (`baluKha`) cleanly on exit.
 *
 * @module pathSpoofer
 * @copyright 2026 Invaer Labs
 * @license Apache-2.0
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

/**
 * Root configuration directory inside the user's home folder (`~/.gareeb`).
 * Since we are too broke (`takaNai`) for cloud storage, everything lives locally
 * right here on the user's machine.
 *
 * @constant {string}
 */
const TAKA_NAI_DIR = path.join(os.homedir(), '.gareeb');

/**
 * Ephemeral sandbox directory (`~/.gareeb/temp_env`) where mirrored game
 * folders and renamed dummy executables are temporarily constructed.
 * This entire directory gets nuked before every new session and upon exit.
 *
 * @constant {string}
 */
const FAKIR_ER_GHOR = path.join(TAKA_NAI_DIR, 'temp_env');

/**
 * Path to the bundled `assets/` folder containing our pre-compiled,
 * ultra-lightweight idle binaries (`dummy.exe` and `dummy_linux`).
 *
 * @constant {string}
 */
const SHUNNO_POCKET_ASSETS = path.join(__dirname, '..', 'assets');

/**
 * Detects the host operating system and resolves the path to the appropriate
 * pre-compiled idle binary inside `assets/`.
 *
 * Why do we need OS-specific dummy binaries?
 * Windows expects a valid PE executable (`dummy.exe`), whereas Linux expects
 * an ELF binary (`dummy_linux`) with executable permissions (`0o755`).
 *
 * @function muriKha
 * @returns {string} Absolute file path to the OS-compatible dummy binary.
 * @throws {Error} Throws if the user is on an unsupported OS (e.g., macOS/darwin).
 */
function muriKha() {
  const goriberOs = process.platform;

  if (goriberOs === 'win32') {
    return path.join(SHUNNO_POCKET_ASSETS, 'dummy.exe');
  }

  if (goriberOs === 'linux') {
    return path.join(SHUNNO_POCKET_ASSETS, 'dummy_linux');
  }

  throw new Error(
    `Unsupported OS: ${goriberOs}. Gareeb only supports Windows and Linux (no MacBook budget here!).`
  );
}

/**
 * Completely removes the temporary sandbox directory (`~/.gareeb/temp_env`).
 *
 * Called both BEFORE starting a new spoof session (to clear any leftover
 * artifacts from a previous crash) and AFTER stopping a session (to leave
 * zero clutter behind).
 *
 * Errors are intentionally swallowed inside a `try/catch` block because on
 * Windows, the OS kernel may hold a brief file lock on a freshly terminated
 * `.exe` for a few milliseconds before releasing it.
 *
 * @function baluKha
 * @returns {void}
 */
function baluKha() {
  try {
    if (fs.existsSync(FAKIR_ER_GHOR)) {
      fs.rmSync(FAKIR_ER_GHOR, { recursive: true, force: true });
    }
  } catch (konoBeparNa) {
    // Windows sometimes holds a short file lock right after process termination.
    // Ignore it silently—the next session will clean it up anyway.
  }
}

/**
 * Builds the spoofed directory tree, copies and renames the dummy binary,
 * and launches the fake game process in idle mode.
 *
 * Step-by-step lifecycle:
 *   1. Validate that `goribGameData` contains valid executable metadata.
 *   2. Locate the OS-specific dummy binary via `muriKha()`.
 *   3. Resolve OS-specific overrides (`osExecutables`) if defined in `games.json`,
 *      falling back to default `executable` and `relativePath` values.
 *   4. Wipe any old sandbox files via `baluKha()` and recreate the exact nested
 *      folder path (e.g., `Engine/Binaries/Win64/`).
 *   5. Copy the dummy binary into that folder under the target game's `.exe` name.
 *   6. On Linux, apply `chmod 755` so the copied file can execute cleanly.
 *   7. Spawn the child process with `stdio: 'ignore'` so it consumes virtually
 *      0% CPU and minimal RAM while staying visible to process scanners.
 *
 * @function takaNai
 * @param {Object} goribGameData - Game configuration object from `games.json`.
 * @param {string} [goribGameData.executable] - Default executable filename (e.g., `"Game.exe"`).
 * @param {string} [goribGameData.relativePath] - Subdirectory path expected by the game.
 * @param {string[]} [goribGameData.arguments] - Optional CLI flags passed to the dummy binary.
 * @param {Object} [goribGameData.osExecutables] - Optional per-OS overrides (`win32` / `linux`).
 * @returns {{ pid: number, exePath: string, os: string }} Active spoof session metadata.
 * @throws {Error} If game metadata is invalid or the dummy binary is missing from `assets/`.
 */
function takaNai(goribGameData) {
  if (!goribGameData || (!goribGameData.executable && !goribGameData.osExecutables)) {
    throw new Error('Invalid game configuration: missing executable metadata.');
  }

  // Step 1: Locate our lightweight dummy binary based on the current OS
  const kachaTaka = muriKha();
  if (!fs.existsSync(kachaTaka)) {
    throw new Error(`Dummy binary not found at: ${kachaTaka}`);
  }

  // Step 2: Check if the game defines platform-specific executable overrides
  // (e.g., different binary names on Linux vs. Windows)
  const boroloxOverride = goribGameData.osExecutables?.[process.platform];
  const asholExeNaam = boroloxOverride?.executable || goribGameData.executable;
  const chorerRasta = boroloxOverride?.relativePath ?? (goribGameData.relativePath || '');
  const fakaArguments = [...(goribGameData.arguments || [])];
  if (
    process.platform === 'win32' &&
    goribGameData.name &&
    !fakaArguments.includes('--title')
  ) {
    fakaArguments.push('--title', goribGameData.name);
  }

  // Step 3: Clean any leftover temporary environment before building a fresh one
  baluKha();

  // Step 4: Construct the mirrored directory structure inside ~/.gareeb/temp_env/
  // Splitting on both `/` and `\` ensures cross-platform path compatibility.
  const bhangaGhor = chorerRasta
    ? path.join(FAKIR_ER_GHOR, ...chorerRasta.split(/[\\/]+/).filter(Boolean))
    : FAKIR_ER_GHOR;

  fs.mkdirSync(bhangaGhor, { recursive: true });

  // Step 5: Copy the dummy binary into the mirrored path with the target game's name
  const nokolGamePath = path.join(bhangaGhor, asholExeNaam);
  fs.copyFileSync(kachaTaka, nokolGamePath);

  // Step 6: Linux requires explicit executable permission bits (rwxr-xr-x)
  if (process.platform !== 'win32') {
    fs.chmodSync(nokolGamePath, 0o755);
  }

  // Step 7: Spawn the idle process in the background with its working directory
  // set to the mirrored folder so path-based detectors see an authentic layout
  const goribBaccha = spawn(nokolGamePath, fakaArguments, {
    cwd: bhangaGhor,
    detached: false,
    stdio: 'ignore'
  });

  goribBaccha.on('error', (dhurBalerError) => {
    console.error(`[!] Spoofed process error: ${dhurBalerError.message}`);
  });

  return {
    pid: goribBaccha.pid,
    exePath: nokolGamePath,
    os: process.platform
  };
}

/**
 * Gracefully terminates an active spoofed process using its Process ID (PID).
 *
 * Sends a `SIGTERM` signal to the spawned idle binary. If the process was
 * already closed externally (e.g., via Task Manager or `kill`), the resulting
 * `ESRCH` error is safely ignored.
 *
 * @function khelKhatam
 * @param {number} pid - The OS Process ID returned by `takaNai()`.
 * @returns {void}
 */
function khelKhatam(pid) {
  if (!pid) return;

  try {
    process.kill(pid, 'SIGTERM');
  } catch (alreadyMorche) {
    // Process may have already exited on its own—nothing left to do.
  }
}

module.exports = {
  TAKA_NAI_DIR,
  FAKIR_ER_GHOR,
  takaNai,
  khelKhatam,
  baluKha
};