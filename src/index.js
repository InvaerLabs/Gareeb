#!/usr/bin/env node

/**
 * @fileoverview Entry point and CLI interface for Gareeb.
 * Handles command-line flags, interactive menus, custom game persistence,
 * session timers, and graceful process shutdown.
 *
 * @copyright 2026 Invaer Labs
 * @license Apache-2.0
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');
const pkg = require('../package.json');
const {
  startFakeProcess,
  stopFakeProcess,
  cleanupTempEnv,
  normalizeExeName
} = require('./pathSpoofer');

const DEFAULT_DB_PATH = path.join(__dirname, '..', 'database', 'games.json');
const USER_DATA_DIR = path.join(os.homedir(), '.gareeb');
const CUSTOM_DB_PATH = path.join(USER_DATA_DIR, 'games.json');

function loadGames() {
  let defaultGames = {};
  let customGames = {};

  try {
    defaultGames = JSON.parse(fs.readFileSync(DEFAULT_DB_PATH, 'utf8'));
  } catch (err) {
    console.error(`[!] Failed to load built-in database: ${err.message}`);
    process.exit(1);
  }

  if (fs.existsSync(CUSTOM_DB_PATH)) {
    try {
      customGames = JSON.parse(fs.readFileSync(CUSTOM_DB_PATH, 'utf8'));
    } catch (err) {
      console.warn(`[!] Warning: Could not read custom games file: ${err.message}`);
    }
  }

  return { ...defaultGames, ...customGames };
}

function saveCustomGame(key, gameEntry) {
  fs.mkdirSync(USER_DATA_DIR, { recursive: true });

  let existing = {};
  if (fs.existsSync(CUSTOM_DB_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(CUSTOM_DB_PATH, 'utf8'));
    } catch (_) {
      existing = {};
    }
  }

  existing[key] = gameEntry;
  fs.writeFileSync(CUSTOM_DB_PATH, JSON.stringify(existing, null, 2), 'utf8');
}

function askQuestion(rl, promptText) {
  return new Promise((resolve) => {
    rl.question(promptText, (answer) => resolve(answer.trim()));
  });
}

function parseDuration(args) {
  const timeIndex = args.findIndex((arg) => arg === '-t' || arg === '--time');
  if (timeIndex === -1) return null;

  const rawValue = args[timeIndex + 1];
  const minutes = Number(rawValue);

  if (!rawValue || Number.isNaN(minutes) || minutes <= 0) {
    console.error('[!] Error: Please provide a valid positive number of minutes for -t / --time.');
    console.log('[*] Example: gareeb -s wwm -t 15');
    process.exit(1);
  }

  return minutes;
}

function showHelp() {
  console.log(`
=========================================
      Gareeb | Discord Quest Spoofer     
=========================================

Usage:
  gareeb [options]

Options:
  -s, --start <game>   Start spoofing a game using its key
  -t, --time <mins>    Auto-stop & clean up after specified minutes
  -c, --custom         Quickly spoof a custom .exe (interactive)
  -a, --add            Add a new game permanently to your list (interactive)
  -l, --list           Show all available games
  --clean              Clean up leftover temp_env files
  -v, --version        Show current version
  -h, --help           Show this help menu

Examples:
  gareeb -s wwm              Start Where Winds Meet until Ctrl+C
  gareeb -s wwm -t 15        Run Where Winds Meet for 15 minutes, then auto-stop
  gareeb -c -t 20            Run a custom game for 20 minutes
  gareeb -a                  Save a new game for future use
`);
}

function showList(games) {
  const keys = Object.keys(games);
  console.log('\nAvailable Games:');
  console.log('-----------------------------------------');

  if (keys.length === 0) {
    console.log('No games found.');
    return;
  }

  keys.forEach((key) => {
    const game = games[key];
    const pathInfo = game.relativePath ? `${game.relativePath}/` : '';
    console.log(`  ${key.padEnd(12)} -> ${game.name} (${pathInfo}${game.executable})`);
  });
  console.log('');
}

function runSpoofSession(gameData, label, durationMinutes = null) {
  console.log(`\n[*] Preparing spoof for: ${label}`);

  let session;
  try {
    session = startFakeProcess(gameData);
  } catch (err) {
    console.error(`[!] Error: ${err.message}`);
    process.exit(1);
  }

  console.log(`[+] OS Detected      : ${session.os}`);
  console.log(`[+] Spoofed Path     : ${session.exePath}`);
  console.log(`[+] Process PID      : ${session.pid}`);

  if (durationMinutes) {
    console.log(`[+] Auto-Stop Timer  : ${durationMinutes} minute(s)`);
  }

  console.log('[*] Keep this open for quest progress. Press Ctrl+C to stop & clean up.\n');

  let isShuttingDown = false;
  let timerHandle = null;

  const shutdown = (reason = 'Manual stop') => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    if (timerHandle) clearTimeout(timerHandle);
    console.log(`\n[*] ${reason}. Stopping process and cleaning up...`);
    stopFakeProcess(session.pid);
    cleanupTempEnv();
    process.exit(0);
  };

  if (durationMinutes) {
    const ms = durationMinutes * 60 * 1000;
    timerHandle = setTimeout(() => {
      shutdown(`Timer finished (${durationMinutes} min)`);
    }, ms);
  }

  process.on('SIGINT', () => shutdown('Interrupted by user'));
  process.on('SIGTERM', () => shutdown('Terminated'));

  setInterval(() => {}, 1 << 30);
}

async function handleCustomSpoof(durationMinutes) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('\n--- Quick Custom Game Spoof ---');
  console.log('Answer a few simple questions (press Enter to skip optional ones):\n');

  const rawExe = await askQuestion(rl, '1. Executable name (e.g. Valorant.exe or Valorant): ');
  if (!rawExe) {
    console.log('[!] Executable name is required. Cancelled.');
    rl.close();
    process.exit(1);
  }

  const relativePath = await askQuestion(
    rl,
    '2. Sub-folder path if needed (e.g. Binaries/Win64) [Optional]: '
  );
  const rawArgs = await askQuestion(
    rl,
    '3. Launch arguments if any (space separated) [Optional]: '
  );

  let finalDuration = durationMinutes;
  if (!finalDuration) {
    const rawTime = await askQuestion(
      rl,
      '4. Auto-stop timer in minutes (e.g. 15) [Optional - leave blank for unlimited]: '
    );
    if (rawTime) {
      const mins = Number(rawTime);
      if (Number.isNaN(mins) || mins <= 0) {
        console.log('[!] Invalid time entered. Cancelled.');
        rl.close();
        process.exit(1);
      }
      finalDuration = mins;
    }
  }

  rl.close();

  const exeName = normalizeExeName(rawExe);
  const argumentsList = rawArgs ? rawArgs.split(/\s+/) : [];

  runSpoofSession(
    {
      name: exeName,
      executable: exeName,
      relativePath: relativePath || '',
      arguments: argumentsList
    },
    `${exeName} (Custom)`,
    finalDuration
  );
}

async function handleAddGame(existingGames) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('\n--- Add a New Game to Gareeb ---');
  console.log('Fill in the details below so you can run it anytime with "gareeb -s <key>":\n');

  const rawKey = await askQuestion(rl, '1. Short key to launch (e.g. val, cs2, hsr): ');
  const key = rawKey.toLowerCase().replace(/\s+/g, '_');

  if (!key) {
    console.log('[!] Game key cannot be empty. Cancelled.');
    rl.close();
    process.exit(1);
  }

  if (existingGames[key]) {
    const overwrite = await askQuestion(
      rl,
      `[?] "${key}" already exists (${existingGames[key].name}). Overwrite? (y/N): `
    );
    if (overwrite.toLowerCase() !== 'y') {
      console.log('[*] Cancelled.');
      rl.close();
      process.exit(0);
    }
  }

  const name = await askQuestion(rl, '2. Full game name (e.g. Valorant): ');
  const rawExe = await askQuestion(rl, '3. Executable file name (e.g. VALORANT-Win64-Shipping.exe): ');

  if (!name || !rawExe) {
    console.log('[!] Both game name and executable are required. Cancelled.');
    rl.close();
    process.exit(1);
  }

  const relativePath = await askQuestion(
    rl,
    '4. Sub-folder path if required (e.g. ShooterGame/Binaries/Win64) [Optional]: '
  );
  const rawArgs = await askQuestion(
    rl,
    '5. Launch arguments if any [Optional]: '
  );

  rl.close();

  const exeName = normalizeExeName(rawExe);
  const newEntry = {
    name,
    executable: exeName,
    relativePath: relativePath || '',
    arguments: rawArgs ? rawArgs.split(/\s+/) : []
  };

  saveCustomGame(key, newEntry);
  console.log(`\n[+] Saved "${name}" successfully!`);
  console.log(`[*] You can now start it anytime using: gareeb -s ${key}\n`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('-h') || args.includes('-help') || args.includes('--help')) {
    showHelp();
    process.exit(0);
  }

  if (args.includes('-v') || args.includes('--version')) {
    console.log(`gareeb v${pkg.version}`);
    process.exit(0);
  }

  if (args.includes('--clean')) {
    cleanupTempEnv();
    process.exit(0);
  }

  const games = loadGames();

  if (args.includes('-l') || args.includes('-list') || args.includes('--list')) {
    showList(games);
    process.exit(0);
  }

  const durationMinutes = parseDuration(args);

  if (args.includes('-c') || args.includes('--custom')) {
    await handleCustomSpoof(durationMinutes);
    return;
  }

  if (args.includes('-a') || args.includes('--add')) {
    await handleAddGame(games);
    process.exit(0);
  }

  const startIndex = args.findIndex((arg) => arg === '-s' || arg === '--start');
  if (startIndex !== -1) {
    const gameKey = args[startIndex + 1];
    if (!gameKey || gameKey.startsWith('-')) {
      console.error('[!] Error: Please provide a game key. Example: gareeb -s wwm');
      process.exit(1);
    }

    const selectedGame = games[gameKey.toLowerCase()];
    if (!selectedGame) {
      console.error(`[!] Error: Game "${gameKey}" not found.`);
      console.log('[*] Run "gareeb -list" to see available games, or "gareeb -a" to add one.');
      process.exit(1);
    }

    runSpoofSession(selectedGame, `${selectedGame.name} (${gameKey})`, durationMinutes);
    return;
  }

  console.error(`[!] Unknown option: ${args[0]}`);
  showHelp();
  process.exit(1);
}

main();