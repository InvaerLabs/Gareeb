#!/usr/bin/env node

/**
 * ============================================================================
 * @fileoverview CLI Entry Point & User Interface for Gareeb (গরীব CLI ইন্টারফেস)
 * ============================================================================
 *
 * Welcome to the front door of Gareeb! 👋
 *
 * If `pathSpoofer.js` is the engine room where fake game folders and idle
 * binaries are spun up, then `index.js` is the control dashboard that talks
 * to the user in the terminal.
 *
 * What does this file handle?
 *   1. Parsing command-line arguments and flags (`-s`, `-c`, `-t`, `-l`, `-f`,
 *      `-a`, `-v`, `-h`).
 *   2. Loading both the bundled game database (`database/games.json`) and any
 *      custom games saved by the user (`~/.gareeb/games.json`), merging them
 *      cleanly so user entries can override or extend defaults.
 *   3. Interactive custom-game creation (`gareeb -a`) for adding games that
 *      aren't in the default list yet.
 *   4. Searching, filtering, and sorting the game catalog (`gareeb -l`, `-f`).
 *   5. Running active spoof sessions with a live elapsed-time counter, optional
 *      auto-stop timer (`-t`), and graceful cleanup on `Ctrl+C` or `SIGTERM`.
 *
 * @module cli
 * @copyright 2026 Invaer Labs
 * @license Apache-2.0
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');

// Import our "Gareeb" engine functions from pathSpoofer.js and alias them
// locally to readable names so the CLI workflow stays super clear.
const {
  TAKA_NAI_DIR: GORIBER_BASA,
  takaNai: nokolGameChaluKoro,
  khelKhatam: khelaBondhoKoro,
  baluKha: aborjonaPorishkarKoro
} = require('./pathSpoofer');

// Read package metadata (mainly version) so CLI output stays in sync with npm
const goriberKagojpotro = require('../package.json');

/**
 * Path to the default bundled database containing 131+ pre-configured games.
 * Read-only reference shipped with the npm package.
 *
 * @constant {string}
 */
const BUNDLED_GAME_DOKKAAN = path.join(__dirname, '..', 'database', 'games.json');

/**
 * Path to the user's personal custom game database inside `~/.gareeb/games.json`.
 * Lets users add their own executables without waiting for a new Gareeb release.
 *
 * @constant {string}
 */
const NIZJER_GAME_DOKKAAN = path.join(GORIBER_BASA, 'games.json');

/**
 * Loads game definitions from both the bundled `games.json` and the user's
 * custom `~/.gareeb/games.json`, then merges them into one dictionary.
 *
 * Why merge both?
 * Bundled games give out-of-the-box convenience, while `userGames` is spread
 * second (`{ ...sobarGame, ...nijossoGame }`) so custom entries or overrides
 * defined by the user take priority without mutating the package files.
 *
 * Corrupt JSON in either file is caught and logged gracefully instead of
 * crashing the entire CLI.
 *
 * @function pataKhor
 * @returns {Object<string, Object>} Combined map of `{ [alias]: gameConfig }`.
 */
function pataKhor() {
  let sobarGame = {};
  let nijossoGame = {};

  if (fs.existsSync(BUNDLED_GAME_DOKKAAN)) {
    try {
      sobarGame = JSON.parse(fs.readFileSync(BUNDLED_GAME_DOKKAAN, 'utf8'));
    } catch (bhangaJsonError) {
      console.error(`[!] Failed to parse bundled games.json: ${bhangaJsonError.message}`);
    }
  }

  if (fs.existsSync(NIZJER_GAME_DOKKAAN)) {
    try {
      nijossoGame = JSON.parse(fs.readFileSync(NIZJER_GAME_DOKKAAN, 'utf8'));
    } catch (nijossoJsonError) {
      console.error(
        `[!] Failed to parse user games.json (${NIZJER_GAME_DOKKAAN}): ${nijossoJsonError.message}`
      );
    }
  }

  return { ...sobarGame, ...nijossoGame };
}

/**
 * Prints the CLI usage guide, supported flags, and practical examples to stdout.
 * Dynamically pulls the current version from `package.json`.
 *
 * @function helpErBoi
 * @returns {void}
 */
function helpErBoi() {
  console.log(`
Gareeb v${goriberKagojpotro.version} - Lightweight Cross-Platform Discord Quest Spoofer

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

/**
 * Displays available games from the database in a clean, aligned terminal list,
 * optionally filtered by a starting letter or search keyword.
 *
 * Filtering & sorting behavior:
 *   - Single-character queries (`length === 1`) match games whose display name
 *     or alias *starts* with that character.
 *   - Multi-character queries match games whose display name or alias *contains*
 *     the keyword anywhere.
 *   - Matching results prioritize items whose name starts with the query before
 *     alphabetical tie-breaking via `localeCompare`.
 *
 * @function muriKhaList
 * @param {Object<string, Object>} sobGames - Merged game dictionary from `pataKhor()`.
 * @param {string|null} [khujarBishoy=null] - Optional letter or keyword filter.
 * @returns {void}
 */
function muriKhaList(sobGames, khujarBishoy = null) {
  let gameList = Object.entries(sobGames);

  if (khujarBishoy) {
    const chotoKhuj = khujarBishoy.toLowerCase();
    const ektaOkkkhor = chotoKhuj.length === 1;

    gameList = gameList.filter(([shortNaam, gameInfo]) => {
      const asholNaam = (gameInfo.name || '').toLowerCase();
      const chotoKey = shortNaam.toLowerCase();

      if (ektaOkkkhor) {
        return asholNaam.startsWith(chotoKhuj) || chotoKey.startsWith(chotoKhuj);
      }
      return asholNaam.includes(chotoKhuj) || chotoKey.includes(chotoKhuj);
    });

    gameList.sort(([, gameA], [, gameB]) => {
      const aAgeShuru = (gameA.name || '').toLowerCase().startsWith(chotoKhuj) ? 0 : 1;
      const bAgeShuru = (gameB.name || '').toLowerCase().startsWith(chotoKhuj) ? 0 : 1;
      if (aAgeShuru !== bAgeShuru) return aAgeShuru - bAgeShuru;
      return (gameA.name || '').localeCompare(gameB.name || '');
    });
  }

  if (gameList.length === 0) {
    console.log(
      khujarBishoy
        ? `[!] No games found matching "${khujarBishoy}".`
        : '[!] No games available in games.json.'
    );
    return;
  }

  const matharLine = khujarBishoy
    ? `Filtered Games ("${khujarBishoy}") — ${gameList.length} found`
    : `Available Games — ${gameList.length} total`;

  console.log(`\n${matharLine}\n${'='.repeat(matharLine.length)}`);
  for (const [shortNaam, gameInfo] of gameList) {
    console.log(`  ${shortNaam.padEnd(20)} -> ${gameInfo.name}`);
  }
  console.log('');
}

/**
 * Resolves a user-supplied game query (alias or display name) against the
 * loaded game catalog using a three-tier matching strategy:
 *   1. Direct exact key lookup (`games[query]`) for O(1) speed.
 *   2. Case-insensitive exact match on either alias or display name.
 *   3. Case-insensitive partial (`includes`) match on alias or display name.
 *
 * @function chorerKhoj
 * @param {Object<string, Object>} sobGames - Merged game dictionary.
 * @param {string} userInput - Raw game alias or name entered by the user.
 * @returns {{ alias: string, data: Object }|null} Matched entry or `null` if not found.
 */
function chorerKhoj(sobGames, userInput) {
  const khujarKotha = userInput.trim().toLowerCase();

  // Tier 1: Direct alias lookup
  if (sobGames[khujarKotha]) {
    return { alias: khujarKotha, data: sobGames[khujarKotha] };
  }

  // Tier 2: Exact match (case-insensitive) on alias or game name
  for (const [shortNaam, gameInfo] of Object.entries(sobGames)) {
    if (
      shortNaam.toLowerCase() === khujarKotha ||
      (gameInfo.name && gameInfo.name.toLowerCase() === khujarKotha)
    ) {
      return { alias: shortNaam, data: gameInfo };
    }
  }

  // Tier 3: Substring fallback so users don't need exact spelling
  for (const [shortNaam, gameInfo] of Object.entries(sobGames)) {
    if (
      shortNaam.toLowerCase().includes(khujarKotha) ||
      (gameInfo.name && gameInfo.name.toLowerCase().includes(khujarKotha))
    ) {
      return { alias: shortNaam, data: gameInfo };
    }
  }

  return null;
}

/**
 * Promisifies `readline.question` so interactive prompts can be awaited cleanly
 * inside `async/await` flows without callback nesting.
 *
 * @function prosnoKoro
 * @param {readline.Interface} kothaBartaInterface - Active readline interface.
 * @param {string} prosno - Prompt message shown to the user.
 * @returns {Promise<string>} Trimmed user answer.
 */
function prosnoKoro(kothaBartaInterface, prosno) {
  return new Promise((resolve) =>
    kothaBartaInterface.question(prosno, (uttor) => resolve(uttor.trim()))
  );
}

/**
 * Launches an interactive prompt flow (`gareeb -a`) that asks the user for a
 * short alias, display name, and executable path, then persists the new game
 * entry into `~/.gareeb/games.json`.
 *
 * Windows backslashes (`\`) in the input path are normalized to `/` before
 * splitting directory and file names via `path.posix`, ensuring consistent
 * relative paths across platforms.
 *
 * @async
 * @function bajeKhorochAdd
 * @returns {Promise<void>}
 */
async function bajeKhorochAdd() {
  const kothaBartaInterface = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  try {
    console.log('\n[*] Add Custom Game to ~/.gareeb/games.json\n');
    const shortNaam = (
      await prosnoKoro(kothaBartaInterface, 'Short alias (e.g., mygame): ')
    ).toLowerCase();
    const asholNaam = await prosnoKoro(
      kothaBartaInterface,
      'Display name (e.g., My Awesome Game): '
    );
    const puroExeRasta = await prosnoKoro(
      kothaBartaInterface,
      'Executable path (e.g., bin/x64/game.exe or game.exe): '
    );

    if (!shortNaam || !asholNaam || !puroExeRasta) {
      console.error('[!] Error: All fields are required.');
      process.exit(1);
    }

    const sojhaRasta = puroExeRasta.replace(/\\/g, '/');
    const folderNaam = path.posix.dirname(sojhaRasta);
    const fileNaam = path.posix.basename(sojhaRasta);

    let puronoNijossoGame = {};
    if (fs.existsSync(NIZJER_GAME_DOKKAAN)) {
      puronoNijossoGame = JSON.parse(fs.readFileSync(NIZJER_GAME_DOKKAAN, 'utf8'));
    }

    puronoNijossoGame[shortNaam] = {
      name: asholNaam,
      executable: fileNaam,
      relativePath: folderNaam === '.' ? '' : folderNaam
    };

    fs.mkdirSync(GORIBER_BASA, { recursive: true });
    fs.writeFileSync(NIZJER_GAME_DOKKAAN, JSON.stringify(puronoNijossoGame, null, 2), 'utf8');

    console.log(`\n[+] Saved "${asholNaam}" (${shortNaam}) to ${NIZJER_GAME_DOKKAAN}`);
  } finally {
    // Always close readline so stdin doesn't keep the event loop hanging
    kothaBartaInterface.close();
  }
}

/**
 * Converts a raw duration in seconds into a zero-padded `HH:MM:SS` string
 * for the live active-session timer display.
 *
 * @function somoyerHisab
 * @param {number} motSecond - Total elapsed seconds since spoofing started.
 * @returns {string} Formatted duration in `HH:MM:SS` format.
 */
function somoyerHisab(motSecond) {
  const ghonta = String(Math.floor(motSecond / 3600)).padStart(2, '0');
  const minute = String(Math.floor((motSecond % 3600) / 60)).padStart(2, '0');
  const second = String(motSecond % 60).padStart(2, '0');
  return `${ghonta}:${minute}:${second}`;
}

/**
 * Starts and manages a live spoofing session:
 *   - Spawns the fake game process via `nokolGameChaluKoro()`.
 *   - Prints session details (OS, spoofed executable path, PID, timer).
 *   - Updates a single-line `[Active Time] HH:MM:SS` counter every second.
 *   - Schedules an optional auto-stop timeout (`-t <minutes>`).
 *   - Registers `SIGINT` (`Ctrl+C`) and `SIGTERM` handlers so stopping the CLI
 *     kills the child process and cleans up `~/.gareeb/temp_env` reliably.
 *
 * Guarded by `khelaSeshHocche` so overlapping signals or timer events never
 * trigger duplicate cleanup logic.
 *
 * @function goriberSession
 * @param {Object} gameConfig - Game metadata object passed to `nokolGameChaluKoro()`.
 * @param {string} labelNaam - Human-readable label displayed in session logs.
 * @param {number|null} [somoyMinute=null] - Optional auto-stop duration in minutes.
 * @returns {void}
 */
function goriberSession(gameConfig, labelNaam, somoyMinute = null) {
  console.log(`\n[*] Preparing spoof for: ${labelNaam}`);

  let chaluSession;
  try {
    chaluSession = nokolGameChaluKoro(gameConfig);
  } catch (chaluKorarBhul) {
    console.error(`[!] Error: ${chaluKorarBhul.message}`);
    process.exit(1);
  }

  console.log(`[+] OS Detected      : ${chaluSession.os}`);
  console.log(`[+] Spoofed Path     : ${chaluSession.exePath}`);
  console.log(`[+] Process PID      : ${chaluSession.pid}`);

  if (somoyMinute) {
    console.log(`[+] Auto-Stop Timer  : ${somoyMinute} minute(s)`);
  }

  const exeLabel = path.basename(chaluSession.exePath);

  console.log(`
=========================================
      Gareeb | Active Process Runner     
=========================================
[+] Process Name : ${exeLabel}
[+] Status       : RUNNING (Idle Mode)
[!] Keep this window open for quest progress.
[*] Press Ctrl+C or close window to stop.
`);

  let cholomanSecond = 0;
  process.stdout.write(`[Active Time] ${somoyerHisab(cholomanSecond)}`);

  // Refresh the elapsed timer in-place on the current terminal line every second
  const ghorirKanta = setInterval(() => {
    cholomanSecond += 1;
    readline.clearLine(process.stdout, 0);
    readline.cursorTo(process.stdout, 0);
    process.stdout.write(`[Active Time] ${somoyerHisab(cholomanSecond)}`);
  }, 1000);

  let khelaSeshHocche = false;
  let autoBondhoTimer = null;

  const sessionBondhoKoro = (karon = 'Manual stop') => {
    if (khelaSeshHocche) return;
    khelaSeshHocche = true;

    clearInterval(ghorirKanta);
    if (autoBondhoTimer) clearTimeout(autoBondhoTimer);

    console.log(`\n[*] ${karon}. Stopping process and cleaning up...`);
    khelaBondhoKoro(chaluSession.pid);
    aborjonaPorishkarKoro();
    process.exit(0);
  };

  if (somoyMinute) {
    const miliSecond = somoyMinute * 60 * 1000;
    autoBondhoTimer = setTimeout(() => {
      sessionBondhoKoro(`Timer finished (${somoyMinute} min)`);
    }, miliSecond);
  }

  process.on('SIGINT', () => sessionBondhoKoro('Interrupted by user'));
  process.on('SIGTERM', () => sessionBondhoKoro('Terminated'));
}

/**
 * Main CLI controller: parses `process.argv`, validates flag values, and
 * dispatches execution to help, version, interactive add, list/filter,
 * preset game spoofing, or custom executable spoofing.
 *
 * @async
 * @function sorkariKaj
 * @returns {Promise<void>}
 */
async function sorkariKaj() {
  const argvList = process.argv.slice(2);

  if (argvList.length === 0 || argvList.includes('-h') || argvList.includes('--help')) {
    helpErBoi();
    process.exit(0);
  }

  if (argvList.includes('-v') || argvList.includes('--version')) {
    console.log(`v${goriberKagojpotro.version}`);
    process.exit(0);
  }

  let talikaMode = false;
  let notunJogMode = false;
  let chakarFilter = null;
  let spoofTargetGame = null;
  let customExeTarget = null;
  let timerMinute = null;

  for (let idx = 0; idx < argvList.length; idx++) {
    const flag = argvList[idx];

    if (flag === '-l' || flag === '--list') {
      talikaMode = true;
    } else if (flag === '-a' || flag === '--add') {
      notunJogMode = true;
    } else if (flag === '-f' || flag === '--filter') {
      if (idx + 1 >= argvList.length || argvList[idx + 1].startsWith('-')) {
        console.error('[!] Error: Please provide a letter or keyword after -f / --filter.');
        process.exit(1);
      }
      chakarFilter = argvList[++idx].trim();
    } else if (flag === '-s' || flag === '--spoof') {
      if (idx + 1 >= argvList.length || argvList[idx + 1].startsWith('-')) {
        console.error('[!] Error: Please provide a game alias or name after -s / --spoof.');
        process.exit(1);
      }
      spoofTargetGame = argvList[++idx];
    } else if (flag === '-c' || flag === '--custom') {
      if (idx + 1 >= argvList.length || argvList[idx + 1].startsWith('-')) {
        console.error('[!] Error: Please provide an executable path after -c / --custom.');
        process.exit(1);
      }
      customExeTarget = argvList[++idx];
    } else if (flag === '-t' || flag === '--time') {
      if (idx + 1 >= argvList.length) {
        console.error('[!] Error: Please provide duration in minutes after -t / --time.');
        process.exit(1);
      }
      const sonkhaMan = Number(argvList[++idx]);
      if (!Number.isFinite(sonkhaMan) || sonkhaMan <= 0) {
        console.error('[!] Error: Timer must be a positive number of minutes.');
        process.exit(1);
      }
      timerMinute = sonkhaMan;
    } else {
      console.error(`[!] Unknown option: ${flag}`);
      helpErBoi();
      process.exit(1);
    }
  }

  if (notunJogMode) {
    await bajeKhorochAdd();
    process.exit(0);
  }

  const sobGames = pataKhor();

  if (talikaMode) {
    muriKhaList(sobGames, chakarFilter);
    process.exit(0);
  }

  if (spoofTargetGame) {
    const khujePaowaGame = chorerKhoj(sobGames, spoofTargetGame);
    if (!khujePaowaGame) {
      console.error(
        `[!] Game "${spoofTargetGame}" not found. Use "gareeb -l" to see available games.`
      );
      process.exit(1);
    }
    goriberSession(
      khujePaowaGame.data,
      `${khujePaowaGame.data.name} (${khujePaowaGame.alias})`,
      timerMinute
    );
    return;
  }

  if (customExeTarget) {
    const sojhaCustomRasta = customExeTarget.replace(/\\/g, '/');
    const customFolder = path.posix.dirname(sojhaCustomRasta);
    const customFile = path.posix.basename(sojhaCustomRasta);

    const nijossoConfig = {
      name: `Custom (${customFile})`,
      executable: customFile,
      relativePath: customFolder === '.' ? '' : customFolder
    };

    goriberSession(nijossoConfig, nijossoConfig.name, timerMinute);
    return;
  }

  helpErBoi();
}

sorkariKaj().catch((ohotatBhul) => {
  console.error(`[!] Unexpected error: ${ohotatBhul.message}`);
  process.exit(1);
});