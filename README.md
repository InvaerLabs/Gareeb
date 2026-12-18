# Gareeb

A lightweight, cross-platform process-path spoofer for Discord quests — built for the gareeb.

> **Note:** This is an open source project. All contributions, feedback, and improvements are welcome.

Publisher: **Invaer Labs**  
License: **Apache License 2.0**

---

## How It Works

Gareeb does **not** hook into the Discord client, inject DLLs, or modify Discord's memory or network traffic. Instead, it uses process-level path spoofing:

1. **Mirrored Directory Setup:** When you run a game spoof, Gareeb creates a temporary directory structure inside `temp_env/` matching the target game's `relativePath` (if specified).
2. **Lightweight Dummy Process:** It copies a small runner (`dummy.exe` on Windows or `dummy_linux` on Linux) into that mirrored path, renames it to match the target executable (such as `Endfield.exe` or `wwm.exe`), and launches it with any configured arguments. On Windows, the runner opens a lightweight window titled with the game's display name.
3. **Quest Detection & Cleanup:** The process stays idle while Discord detects the running executable path/name. When you press `Ctrl+C` or when the `-t` / `--time` timer finishes, Gareeb stops the process and removes `temp_env/`.

Custom games added via the CLI are stored separately in `~/.gareeb/games.json` so they are not overwritten when you update the npm package.

---

## Installation

### Global Installation (Recommended)

```bash
npm install -g gareeb
```

### Run on Demand with `npx`

```bash
npx gareeb -l
```
### Manual usage from source

```bash
git clone https://github.com/InvaerLabs/Gareeb
cd Gareeb
chmod +x src/cli.js #for linux users
npm link #If it doesn't work, try with sudo (for linux)
```


## CLI usage

```bash
gareeb [options]
```


| Option | Alias | Description | Example |
| :--- | :--- | :--- | :--- |
| `-s <game>` | `--start <game>` | Start spoofing a game by its database or custom key | `gareeb -s wwm` |
| `-t <minutes>` | `--time <minutes>` | Auto-stop the process and clean up after `<minutes>` | `gareeb -s hsr -t 15` |
| `-c` | `--custom` | Interactively spoof a custom executable without saving | `gareeb -c` |
| `-a` | `--add` | Interactively add a new game to `~/.gareeb/games.json` | `gareeb -a` |
| `-l` | `--list` | List all built-in and user-added games | `gareeb -l` |
| `-f <query>` | `--filter <query>` | Filter game list by first letter or keyword (used with -l) | `gareeb -l -f w / gareeb -l -f cyber` |
| `--clean` | — | Remove leftover files in `temp_env/` | `gareeb --clean` |
| `-v` | `--version` | Print the installed version of Gareeb | `gareeb -v` |
| `-h` | `--help` | Show the help menu | `gareeb -h` |

> **Filter tip (`-f` / `--filter`):** Pass a single letter (`a–z`) to match games starting with that character/alias, or pass a keyword to search across game names and short aliases (`gareeb -l -f gta`).

## Common Examples

- Start a built-in game:

    ```bash
    gareeb -s endfield
    ```

- Run a game spoof for 20 minutes and exit automatically:

    ```bash
    gareeb -s zzz -t 20
    ```

- Spoof a custom executable interactively:

    ```bash
    gareeb -c
    ```

- Save a new game permanently for your user account:

    ```bash
    gareeb -a
    ```

- Clean up temp_env/ manually:

    ```bash
    gareeb --clean
    ```
## 🙏 Credits & Testers
* **[Ultentin](https://github.com/Ultentin)**    - Windows testing & bug reporting

## Warnings & Important Notes

- **Discord Terms of Service (ToS):** Using tools to simulate game activity for quests or rewards may conflict with Discord's Terms of Service or Community Guidelines. Use this software at your own risk; Invaer Labs is not responsible for account restrictions, quest invalidation, or other enforcement actions.

- **Quest Verification Changes:** Discord periodically updates how quests verify eligibility and activity (including changes introduced around April 2026 and later). Process-path presence alone may not satisfy every quest type or future verification check.

- **Antivirus / Security Scanners:** Because Gareeb spawns an executable with a game's name inside a temporary folder (`temp_env/`), some security tools or endpoint scanners may flag the behavior or dummy binary. If needed, inspect the source and `assets/` binaries or add an exclusion for your working/temp folder.

- **Leftover Processes or Temp Files:** If your terminal closes abruptly or your system loses power during a session, a background dummy process or `temp_env/` folder may remain. Run `gareeb --clean` and terminate any leftover dummy process in Task Manager (`tasklist` / `taskkill`) or your Linux system monitor (`ps` / `kill`).

- **Platform Support:** Built for Windows and Linux (`dummy.exe` and `dummy_linux`). Exact folder structures or executable names can vary by launcher, region, or game patch—if a default path does not match, test with `relativePath` set to `""` or adjust it via `gareeb -a`.


## License

- License: Apache License, Version 2.0 — see [License](LICENSE) for more.

## Contributing

Contributions are welcome! If you find bugs, have feature requests, add games data, or want to improve Gareeb:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## Support

For issues, questions, or feature requests, please open an issue on the project repository.

---

**Version:** 1.1.2  
**Last Updated:** December 2026
