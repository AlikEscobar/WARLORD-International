# WARLORD International

**Star Citizen fleet coordination for Windows and Linux** · 0.26.3 · Community test build

Plan a crew, give timed orders and follow acknowledgments from your HUD. WARLORD connects a private fleet of up to 50 players directly. There is no WARLORD account or central server. One player must provide a reachable network address. Start with two trusted players in training mode.

[Download Windows x64](https://github.com/AlikEscobar/WARLORD-International/releases/download/v0.26.3/WARLORD-0.26.3-International-Windows-x64.zip) · [Download Linux x64](https://github.com/AlikEscobar/WARLORD-International/releases/download/v0.26.3/WARLORD-0.26.3-International-Linux-x64.zip) · [Release notes and checksums](https://github.com/AlikEscobar/WARLORD-International/releases/tag/v0.26.3)

| Platform | Start after extracting the entire ZIP into a new folder | HUD |
|---|---|---|
| Windows x64 | Double-click `Start.cmd`. Python is included. | External overlay and browser |
| Linux x86-64 | Run `bash start.sh` as a regular user. Use standard CPython 3.13 or 3.14 on glibc for bundled telemetry support. | Browser |

[Deutsch](START-DE.txt) · [Русский](START-RU.txt) · [Test record](TESTING.md) · [Security and privacy](SECURITY.md) · [Third-party notices](THIRD_PARTY.md)

**Before you install** · This is an independent, free, noncommercial fan project. It is not affiliated with, endorsed or supported by RSI or Cloud Imperium Games. Review the [developer terms](RSI-LICENSE.txt) and [operating limits](SECURITY.md). Before using or redistributing the Windows build, review the [Microsoft Distributable Code conditions](THIRD_PARTY.md#windows-runtime). All players should use this build and fresh WL26 invitations.

![Fleet command showing a sample operation with a flagship, assigned teams, crew and resource pools](fleet.png)

## From a plan to a live operation

- **Fleet command** · Pick a flagship, add escorts, attach flight or ground teams and assign players to seats. Save an empty formation for the next operation.
- **Team command** · Give a team or one player an order with an optional deadline. Follow acknowledgments, contact reports and availability.
- **Member** · Check your assignment, report a problem and follow fleet, team and personal objectives. Built-in messages use each player's language.
- **My space** · Set up your local Star Citizen connection and adjust your HUD. Game readings and your passphrase stay on your device. Check your public handle before joining. Everyone in the operation can read its orders and reports.

## Language selection

English is the default on a fresh profile. Select the flag on the start screen or on any of the four operation tabs. Choose English, German, Russian, French, Spanish, Simplified Chinese, Japanese, Italian, Brazilian Portuguese or Dutch. The list scrolls on short screens and supports arrow keys, Enter and Escape. WARLORD remembers the choice in the local profile. Players in one fleet can use different languages.

The planner, telemetry interface, team and member views and Panorama HUD use local dictionaries. Built-in commands and reports are displayed in each recipient’s selected language. Callsigns, ship model names, user-defined group names, custom text and instructions typed by players are preserved. No translation service is required. Appropriate system fonts are needed to display Chinese or Japanese. The Windows overlay requests Microsoft YaHei UI or Yu Gothic UI for those scripts.

## Telemetry

The landing page and My space now use the same connection panel. It updates even if an input has focus. A silent stream is canceled after nine seconds. A recent sample remains usable for at most six seconds after it was received. Temporary failures trigger a new attempt after two seconds. A rejected credential stops retries immediately. For a new live operation, the game handle automatically replaces any manually typed name as soon as the game reports it. Check the name above the create or join button. The field becomes editable in training and restores your draft. If a form entry is missing, a message appears next to the button.

The Windows package has one launcher, Start.cmd. Select the Windows save option to reconnect on the next launch. A code is stored only after the first valid frame. Forget removes the stored credential. The Linux package has one launcher, start.sh, and keeps the code in memory. The source archive includes both scripts for developers.

## Before you start

The first contact needs a numeric IP address that your teammates can reach. No vendor server, account, public directory, external address lookup or automatic router configuration. On a LAN use the contact's LAN IP. Across the internet the contact needs a reachable public IPv4 address with TCP forwarding to that PC or a globally reachable IPv6 address and a matching firewall rule. The default fleet port is TCP 47839. The local browser and game ports must remain private. All members can read fleet messages, including addressed orders. Only exchange invitations privately. See [SECURITY.md](SECURITY.md) for what is shared and how to stop sharing.

## First flight

1. Unzip the complete package into a new directory. Windows x64 users run `Start.cmd`. Linux users run `bash start.sh` without sudo. Keep the terminal open. If the browser does not open, use the local link printed there. Never send that link to another player.
2. Enter your handle. For a first connectivity test, everyone should select **Training without game telemetry**. Live mode requires local Game Telemetry. In Star Citizen choose Options → Comms, FOIP, VR & Head Tracking. Set **Local Services Access** to **Local Only** and **Game Telemetry** to **Yes**. Paste the current Game Telemetry Passphrase into WARLORD on your own PC and click Connect or press Enter. Wait for the game handle to appear automatically and check it before you create or join a fleet. If needed, use Diagnostics → Copy status. Never send anyone your passphrase. See the [RSI telemetry guide](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/). Use the same mode for the entire fleet.
3. One person selects **Create fleet**, supplies an operation name and a reachable address with port. Suggested addresses are local interface candidates, not an external connectivity test. Choose **Invite → Copy** and privately send the complete WL26 invitation. Generate a different one for each player. They expire after 15 minutes.
4. Other players select **Join fleet**, paste the invitation, and wait. Compare the 12-character ID over a trusted voice channel. FleetCom approves each request. The first five admissions including the founder determine the voting group. Choose them carefully.
5. Creating the fleet opens the planner for FleetCom. Set a flagship from the ship catalog, load a template or drag a hull from the resource pool. Each escort is a ship with its own crew. Attach teams via the plus sign on the ship, drag their handles to reorder them and assign vehicles. Saved fleet templates contain groups, ships, vehicles and vacancies. A previous WARLORD template can be imported as JSON. Manually entered handles are planning placeholders. They do not grant command rights or receive messages.
6. Approve the application in the lower part of the player pool after checking the ID. Drag the new player from the upper pool onto your flagship and select Engineer. Set a fleet objective above the tree and a group objective on the flagship. In Team command, send the engineer a 30-second personal order. The other player can acknowledge it under Member and report AFK for ten minutes and low ammo. Use P2P in the navigation bar to manage contacts and choose a successor.
7. HUD → Live shows the current operation. Demo uses sample data. Windows supports a separate overlay. Linux uses the live browser view. Select a monitor, move the HUD, and adjust size and opacity. Full-screen games may obscure the external Windows overlay. Use My space to adjust the game connection, then leave the fleet and stop the terminal with Ctrl+C when finished. Closing a tab leaves the network process running.
8. The service record covers the current operation. Portraits and settings are local. Long-term careers, awards, cross-session accounts and cloud storage are outside this build.

## Redundancy

The founder is the first contact and initial FleetCom. Up to two trusted players can volunteer their own reachable addresses. A second usable path is needed for failover when the first contact goes down. Check the actual contact count on each PC. With fewer than five members the founder must stay online. At five members, three of the fixed five automatically sign each new snapshot. Five people can exercise the whole flow since contact and voting roles can overlap.

If FleetCom loses connectivity for 30 seconds, the designated deputy may request command. If the deputy is also absent, agree on one eligible member before clicking. A quorum must confirm the new state. The original process can request command back when reconnected. A restarted process has a new identity. A successful handover puts the newly elected leader on the bridge and the previous leader in reserve. Recheck crew assignments after command returns. A split vote or an interrupted write can pause the operation. Start a new room if it cannot recover. See [TESTING.md](TESTING.md).

## Source checkout

Use stock 64-bit CPython 3.10–3.14 with TLS 1.3 and OpenSSL 3 or 1.1.1. The Linux launcher also accepts 3.9 for training. Only the optional telemetry reader needs gRPC and protobuf. From this directory run the following for an offline training session.

```sh
python main.py
```

On Linux the Python command may be `python3`. On Windows use the standard python.org installation with its OpenSSL DLLs. With source installs the Windows launcher expects the separate portable runtime, so use Python directly. For local telemetry use a virtual environment and install the optional dependencies where compatible wheels exist.

```sh
python -m venv .venv
# Linux
.venv/bin/python -m pip install --only-binary=:all: -r requirements.txt
.venv/bin/python main.py
# Windows
.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements.txt
.venv\Scripts\python.exe main.py
```

The Windows distribution reuses the 0.24 CPython 3.12 runtime, grpcio 1.71.0 and protobuf 5.29.6. Linux includes the previous 0.23.3 offline wheels for standard CPython 3.13/3.14 x86-64 on glibc. It checks hashes before unpacking these into a temporary directory. Other Linux setups can start in training mode without any pip install. The source archive deliberately excludes runtimes and wheels.

## Repository contents

- `main.py` serves only the local UI. `index.html`, `ui.js` `style.css`, `languages.js` and `languages.css` provide the start screen and shared language menu.
- `fleet.html`, `planner.js`, `bridge.js` and `boards.js` implement the ten-language operation interface. The public catalog uses local vector symbols for 272 ship models and 47 ground vehicles. Model data are a snapshot. Check the in-game loadout before flight.
- `profile_store.py` persists the personal portrait, language, symbol preference and fleet templates. `structure.py` validates the command hierarchy.
- `fleet.py` manages roles, state transitions and confirmations. `network.py` and `peer_identity.py` handle transport and session keys.
- `instruments.py` reads local game data. `overlay.py`, `panorama.py` and `windoworder.py` handle the Windows HUD. The browser preview in `hud.js` draws the same instructions.
- `selftest.py` and `test/` exercise the distributed behavior and local instruments.

For catalog background, see the [RSI Ship Matrix](https://robertsspaceindustries.com/en/ship-matrix), [Star Citizen Wiki](https://starcitizen.tools/) and [ship data snapshot](https://github.com/StarCitizenWiki/scunpacked-data/blob/997c6a2e221c432ab8dfd43cbbca640b4e2e8494/ships.json).

## Feedback and rights

Use [GitHub Issues](https://github.com/AlikEscobar/WARLORD-International/issues) for reproducible problems or suggestions. Include the build, operating system, language, steps and expected result. Never post credentials, invitation codes, private URLs, network addresses or player details. For private matters follow [the reporting instructions](SECURITY.md#report-a-problem).

The generated telemetry bindings are covered by [RSI-LICENSE.txt](RSI-LICENSE.txt). The adapter, operation interface, session protocol, overlay and launchers are WARLORD integrations. Each bundled dependency retains its own [terms](THIRD_PARTY.md). Publishing the source for inspection does not grant a separate open-source license for WARLORD.
