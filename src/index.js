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
const {
  GAREEB_DIR,
  startFakeProcess,
  stopFakeProcess,
  cleanupTempEnv
} = require('./pathSpoofer');

const pkg = require('../package.json');
const DEFAULT_GAMES_PATH = path.join(__dirname, '..', 'database', 'games.json');
const USER_GAMES_PATH = path.join(GAREEB_DIR, 'games.json');

function loadGames() {
  let defaultGames = {};
  let userGames = {};

  if (fs.existsSync(DEFAULT_GAMES_PATH)) {
    try {
      defaultGames = JSON.parse(fs.readFileSync(DEFAULT_GAMES_PATH, 'utf8'));
    } catch (err) {
      console.error(`[!] Failed to parse bundled games.json: ${err.message}`);
    }
  }

  if (fs.existsSync(USER_GAMES_PATH)) {
    try {
      userGames = JSON.parse(fs.readFileSync(USER_GAMES_PATH, 'utf8'));
    } catch (err) {
      console.error(`[!] Failed to parse user games.json (${USER_GAMES_PATH}): ${err.message}`);
    }
  }

  return { ...defaultGames, ...userGames };
}

function printHelp() {
  console.log(`
Gareeb v${pkg.version} - Lightweight Cross-Platform Discord Quest Spoofer

Usage:
  gareeb [options]

Options:
  -s, --spoof <game>        Spoof a game by alias or name (e.g., gareeb -s wwm)
  -c, --custom <exePath>    Spoof a custom executable path (e.g., "bin/x64/game.exe")
  -t, --time <minutes>      Auto-stop spoofing after given minutes
  -l, --list                List available games in the database
  -f, --filter <query>      Filter game list by starting letter or keyword (with -l)
  -a, --add                 Add a custom game interactively to ~/.gareeb/games.json
  -v, --version             Show CLI version
  -h, --help                Show this help message

Examples:
  gareeb -l
  gareeb -l -f w
  gareeb -l -f cyber
  gareeb -s cp2077 -t 15
  gareeb -c "Engine/Binaries/Win64/Game.exe"
`);
}

function printGamesList(games, filterQuery = null) {
  let entries = Object.entries(games);

  if (filterQuery) {
    const query = filterQuery.toLowerCase();
    const isSingleChar = query.length === 1;

    entries = entries.filter(([alias, game]) => {
      const name = (game.name || '').toLowerCase();
      const key = alias.toLowerCase();

      if (isSingleChar) {
        return name.startsWith(query) || key.startsWith(query);
      }
      return name.includes(query) || key.includes(query);
    });

    entries.sort(([, a], [, b]) => {
      const aStarts = (a.name || '').toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = (b.name || '').toLowerCase().startsWith(query) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return (a.name || '').localeCompare(b.name || '');
    });
  }

  if (entries.length === 0) {
    console.log(
      filterQuery
        ? `[!] No games found matching "${filterQuery}".`
        : '[!] No games available in games.json.'
    );
    return;
  }

  const header = filterQuery
    ? `Filtered Games ("${filterQuery}") — ${entries.length} found`
    : `Available Games — ${entries.length} total`;

  console.log(`\n${header}\n${'='.repeat(header.length)}`);
  for (const [alias, game] of entries) {
    console.log(`  ${alias.padEnd(20)} -> ${game.name}`);
  }
  console.log('');
}

function resolveGame(games, input) {
  const query = input.trim().toLowerCase();

  if (games[query]) {
    return { alias: query, data: games[query] };
  }

  for (const [alias, data] of Object.entries(games)) {
    if (alias.toLowerCase() === query || (data.name && data.name.toLowerCase() === query)) {
      return { alias, data };
    }
  }

  for (const [alias, data] of Object.entries(games)) {
    if (
      alias.toLowerCase().includes(query) ||
      (data.name && data.name.toLowerCase().includes(query))
    ) {
      return { alias, data };
    }
  }

  return null;
}

function promptQuestion(rl, question) {
  return new Promise((resolve) => rl.question(question, (answer) => resolve(answer.trim())));
}

async function addCustomGameInteractive() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    console.log('\n[*] Add Custom Game to ~/.gareeb/games.json\n');
    const alias = (await promptQuestion(rl, 'Short alias (e.g., mygame): ')).toLowerCase();
    const name = await promptQuestion(rl, 'Display name (e.g., My Awesome Game): ');
    const fullExePath = await promptQuestion(
      rl,
      'Executable path (e.g., bin/x64/game.exe or game.exe): '
    );

    if (!alias || !name || !fullExePath) {
      console.error('[!] Error: All fields are required.');
      process.exit(1);
    }

    const normalized = fullExePath.replace(/\\/g, '/');
    const dirName = path.posix.dirname(normalized);
    const baseName = path.posix.basename(normalized);

    let existingUserGames = {};
    if (fs.existsSync(USER_GAMES_PATH)) {
      existingUserGames = JSON.parse(fs.readFileSync(USER_GAMES_PATH, 'utf8'));
    }

    existingUserGames[alias] = {
      name,
      executable: baseName,
      relativePath: dirName === '.' ? '' : dirName
    };

    fs.mkdirSync(GAREEB_DIR, { recursive: true });
    fs.writeFileSync(USER_GAMES_PATH, JSON.stringify(existingUserGames, null, 2), 'utf8');

    console.log(`\n[+] Saved "${name}" (${alias}) to ${USER_GAMES_PATH}`);
  } finally {
    rl.close();
  }
}

function formatDuration(totalSeconds) {
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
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

  const processLabel = path.basename(session.exePath);

  console.log(`
=========================================
      Gareeb | Active Process Runner     
=========================================
[+] Process Name : ${processLabel}
[+] Status       : RUNNING (Idle Mode)
[!] Keep this window open for quest progress.
[*] Press Ctrl+C or close window to stop.
`);

  let elapsedSeconds = 0;
  process.stdout.write(`[Active Time] ${formatDuration(elapsedSeconds)}`);

  const tickerHandle = setInterval(() => {
    elapsedSeconds += 1;
    readline.clearLine(process.stdout, 0);
    readline.cursorTo(process.stdout, 0);
    process.stdout.write(`[Active Time] ${formatDuration(elapsedSeconds)}`);
  }, 1000);

  let isShuttingDown = false;
  let timerHandle = null;

  const shutdown = (reason = 'Manual stop') => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    clearInterval(tickerHandle);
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
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    printHelp();
    process.exit(0);
  }

  if (args.includes('-v') || args.includes('--version')) {
    console.log(`v${pkg.version}`);
    process.exit(0);
  }

  let listMode = false;
  let addMode = false;
  let filterQuery = null;
  let spoofTarget = null;
  let customTarget = null;
  let durationMinutes = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-l' || arg === '--list') {
      listMode = true;
    } else if (arg === '-a' || arg === '--add') {
      addMode = true;
    } else if (arg === '-f' || arg === '--filter') {
      if (i + 1 >= args.length || args[i + 1].startsWith('-')) {
        console.error('[!] Error: Please provide a letter or keyword after -f / --filter.');
        process.exit(1);
      }
      filterQuery = args[++i].trim();
    } else if (arg === '-s' || arg === '--spoof') {
      if (i + 1 >= args.length || args[i + 1].startsWith('-')) {
        console.error('[!] Error: Please provide a game alias or name after -s / --spoof.');
        process.exit(1);
      }
      spoofTarget = args[++i];
    } else if (arg === '-c' || arg === '--custom') {
      if (i + 1 >= args.length || args[i + 1].startsWith('-')) {
        console.error('[!] Error: Please provide an executable path after -c / --custom.');
        process.exit(1);
      }
      customTarget = args[++i];
    } else if (arg === '-t' || arg === '--time') {
      if (i + 1 >= args.length) {
        console.error('[!] Error: Please provide duration in minutes after -t / --time.');
        process.exit(1);
      }
      const parsed = Number(args[++i]);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        console.error('[!] Error: Timer must be a positive number of minutes.');
        process.exit(1);
      }
      durationMinutes = parsed;
    } else {
      console.error(`[!] Unknown option: ${arg}`);
      printHelp();
      process.exit(1);
    }
  }

  if (addMode) {
    await addCustomGameInteractive();
    process.exit(0);
  }

  const games = loadGames();

  if (listMode) {
    printGamesList(games, filterQuery);
    process.exit(0);
  }

  if (spoofTarget) {
    const matched = resolveGame(games, spoofTarget);
    if (!matched) {
      console.error(`[!] Game "${spoofTarget}" not found. Use "gareeb -l" to see available games.`);
      process.exit(1);
    }
    runSpoofSession(matched.data, `${matched.data.name} (${matched.alias})`, durationMinutes);
    return;
  }

  if (customTarget) {
    const normalized = customTarget.replace(/\\/g, '/');
    const dirName = path.posix.dirname(normalized);
    const baseName = path.posix.basename(normalized);

    const customGameData = {
      name: `Custom (${baseName})`,
      executable: baseName,
      relativePath: dirName === '.' ? '' : dirName
    };

    runSpoofSession(customGameData, customGameData.name, durationMinutes);
    return;
  }

  printHelp();
}

main().catch((err) => {
  console.error(`[!] Unexpected error: ${err.message}`);
  process.exit(1);
});