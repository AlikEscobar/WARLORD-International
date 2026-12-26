# Test record · 0.26.3

## Repeat locally

The test starts real loopback TLS connections inside one Python process. All test identities and operation data are disposable. No command opens a game, external service or browser.

```sh
python -B -m unittest discover -s test -v
python -B selftest.py
python -B selftest.py --players 50 --failover
```

In a platform package, run these commands from the app directory. On Windows the portable package can use `runtime\python.exe` instead of `python`. The basic check is also available from the package root with `Start.cmd --test` or `bash start.sh --test`. Use `--check` to check modules only. On Linux use python3. The last exercise waits through the real 30-second takeover interval. The optional stream test skips if gRPC is unavailable.

## Observations in the development environment

- Linux, CPython 3.13 with the supplied Linux wheels. All 44 automated checks passed. Tests cover a synthetic local gRPC stream, a wrong test credential, a valid stream, vitals extraction, silent stream, rate limiting, disconnect, reconnect and a simulated Windows credential store.
- In 0.26.2 a Qt browser test with a simulated game started with a different name in the field. The live name replaced it, and clicking Create opened the command board. Switching to training twice restored the edited training name. A second test created a loopback fleet, switched languages before joining, and verified the host received the game name. Repeat these checks in the field when possible.
- The 0.26.1 local browser test uses a mock game. It exercises rejection and a successful connection on the landing page, creating a live test fleet, then disconnecting and pressing Enter in My space. The reported name now appears while the panel stays open.
- In 0.26.3 the network test used fifty client objects in one Python process on a single Linux machine, with an eleven-group plan. Three contact PCs were simulated with 144 TLS connections. Three votes from the five designated peers were sufficient for confirmation. All replicas received the objective, team order, individual order, acknowledgment and report. The deputy took over after the founder was disconnected. The original process reconnected and reclaimed command.
- The earlier 0.26.0 local Qt WebEngine render on Linux exercised invitation approval, flagship selection, assigning an engineer, giving a timed order and checking a reply plus concurrent AFK and low-ammo messages in the browser HUD. A separate scripted DOM test covered the landing page, navigation, five planner languages, template persistence, vehicle plans and leaving the session.
- No native Windows session, real Star Citizen, public internet path, mixed-OS fleet, fullscreen overlay or externally audited security result is established by these checks.

## Language acceptance

A local Linux Qt WebEngine test on 0.26.3 checked the menu on the landing page and the operation interface. It switched through all ten locales on training data, checked the active choice, menu geometry and scrolling, rendered all four tabs, and verified the stored language. Unit tests cover every built-in label, HUD language and local language preference. These checks do not establish native-speaker review or native Windows font coverage.

To repeat, use the flag menu. Start with a new profile in English, select a language, enter training, open a sample plan, switch on each tab, and restart to check the saved selection. For a live check, ask two testers with different language settings to send a preset order with a custom note. Only the preset label should change.

## Field acceptance

1. Start two testers on different networks, Windows and Linux if possible. Verify approval and a 30-second personal order in training. Record which contacts are reachable. Do not collect IP addresses from participants in bug reports.
2. Repeat in live mode. Confirm that game readings are local, then disable local telemetry and check that command submission pauses. Check monitor selection and HUD positioning on Windows. Verify the compact view on Linux.
3. Enroll five known testers. Add the second and third reachable contacts. Verify each PC sees the paths. Assign a deputy. Disconnect FleetCom from the network without exiting the app. Check that the successor button appears after 30 seconds, current orders agree and the original leader can request control after reconnecting.
4. Confirm loss of three of the five witnesses stops approvals. Do not rely on outdated orders. A permanent split or a restarted witness may require a new room.
5. Increase group size only after these checks. Report OS, version, mode, action, displayed error and elapsed time. Redact handles, IPs, credentials, invitation text, fingerprints and local links.
