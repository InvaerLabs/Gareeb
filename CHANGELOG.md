# Changelog

All notable changes to **Gareeb** are documented in this file.

---

## [1.1.0] - 2026-12-02

### Added
- **List Filtering (`-f` / `--filter`):** Filter the game database by starting character (`a–z`) or keyword when running `gareeb -l` (e.g., `gareeb -l -f w`, `gareeb -l -f gta`).
- **Expanded & Standardized Game Database (`database/games.json`):** Relocated the bundled database to a dedicated `database/` directory and expanded it to **132 verified titles** (including GTA V, GTA VI, EVE Online, Roblox, Baldur's Gate 3, Call of Duty: Warzone, EA SPORTS FC 25/26, Overwatch 2, Path of Exile 2, Hollow Knight: Silksong, and Zenless Zone Zero).
- **Short 6-Character UIDs:** Standardized all game aliases/UIDs to a maximum of 6 characters for faster CLI typing.
- **Active Process Runner UI:** Added a structured terminal status banner and a live `[Active Time]` (`HH:MM:SS`) duration counter during spoofing sessions.
- **OS-Aware Executable Selection:** Added support for `osExecutables` (`win32` / `linux`) with automatic fallback to default paths.

### Changed
- **Ultra-Minimal Dummy Binary:** Replaced the dummy process with a 5-line C++ idle sleep binary to keep binary footprint minimal and lightweight.
- **Documentation:** Updated `README.md` command tables with `-f` / `--filter` usage and examples.

---

## [1.0.1] - 2026-12-01

### Fixed
- **Permission (`EACCES`) Errors:** Moved temporary spoof environments and custom game configurations from the package directory to the user's home directory (`~/.gareeb/temp_env` and `~/.gareeb/games.json`) so global npm installations work without permission issues.
- **Process Cleanup:** Improved automatic cleanup of temporary executables on exit (`SIGINT`, `SIGTERM`, and auto-stop timers).

---

## [1.0.0] - 2026-12-01

### Added
- **Initial Release:** Lightweight cross-platform (Windows & Linux) CLI tool for Discord quest and game activity spoofing.
- **Core CLI Commands:**
  - `-s, --spoof <game>` to spoof games from the built-in database.
  - `-c, --custom <path>` to spoof custom relative executable paths.
  - `-t, --time <minutes>` for auto-stop session timers.
  - `-l, --list` to display available games.
  - `-a, --add` to interactively save custom games.