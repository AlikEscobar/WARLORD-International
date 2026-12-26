#!/usr/bin/env bash
# WARLORD for Linux. No downloads, root privileges or package installs.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
if [[ -f app/main.py ]]; then cd app; fi
unset PYTHONHOME PYTHONPATH PYTHONSTARTUP
if ((EUID == 0)); then
    echo 'Start without sudo. / Запускай без sudo. / Ohne sudo starten.' >&2
    exit 1
fi
case "${1:-}" in
    ''|--check|--no-browser|--test) ;;
    *) echo 'Usage: bash start.sh [--check | --no-browser | --test]' >&2; exit 2 ;;
esac
if (($# > 1)); then echo 'Use only one option.' >&2; exit 2; fi
if [[ ! -f main.py || ! -f languages.js || ! -f languages.css || ! -f game.js || ! -f game.css || ! -f instruments.py || ! -f index.html || ! -f fleet.html || ! -f planner.js || ! -f labels14.json ]]; then
    echo 'Extract the entire ZIP first. / Распакуй весь архив. / ZIP vollständig entpacken.' >&2
    exit 1
fi
# Prefer the supported offline ABI if the distribution includes wheels.
choices=(.venv/bin/python python3 python3.13 python3.14 python3.12 python3.11 python3.10 python3.9 python)
if [[ -d wheels ]]; then choices=(python3.13 python3.14 "${choices[@]}"); fi
py=''
for name in "${choices[@]}"; do
    if command -v "$name" >/dev/null 2>&1 && "$name" -I -B -c '
import ssl,sys,sysconfig,ctypes
sys.exit(not (sys.implementation.name=="cpython" and ssl.HAS_TLSv1_3 and
              (3,9)<=sys.version_info[:2]<=(3,14) and
              not sysconfig.get_config_var("Py_GIL_DISABLED")))
' >/dev/null 2>&1; then
        py=$name
        break
    fi
done
if [[ -z "$py" ]]; then
    echo 'CPython 3.9–3.14 + OpenSSL 1.1.1 or 3.x required. / Нужен CPython 3.9–3.14 и OpenSSL.' >&2
    exit 1
fi

# Run in the selected interpreter. Nothing is installed in system Python.
launcher=$(cat <<'PY'
import hashlib
import io
import os
from pathlib import Path
import platform
import runpy
import sys
import tempfile
import zipfile

root = Path.cwd()
mode = sys.argv[1:]
print("WARLORD / Python", sys.version.split()[0], "/", platform.machine(), flush=True)
sys.path.insert(0, str(root))
try:
    from peer_identity import Identity
    from instruments import Instruments
except (RuntimeError, ImportError, AttributeError, OSError):
    sys.exit("OpenSSL (libcrypto) 1.1.1 or 3.x required. / Проверь OpenSSL.")

def can_unpack():
    if not (root/"wheels").is_dir():
        return False
    if sys.version_info.minor not in (13,14) or platform.machine() not in ("x86_64", "amd64") or sys.maxsize < 2**32:
        return False
    try:
        version = os.confstr("CS_GNU_LIBC_VERSION").split()[-1]
        return tuple(map(int,version.split(".")[:2])) >= (2,17)
    except (AttributeError, OSError, ValueError, IndexError):
        return False

def unpack(directory):
    # Check the exact bytes being unpacked. Do not execute files from wheels/.
    tag = "cp3" + str(sys.version_info.minor)
    native = {"cp313":"119d788ef30e6e067d5177eb8ce3b40a458af352f7b8e3f08447788ccf7d5a13",
              "cp314":"b16a8a520dcb8dc8eafdc464e8810257b3bcfab5d30421ba1489fe38ee8f49bd"}
    files = {
        f"grpcio-1.78.2-{tag}-{tag}-manylinux2014_x86_64.manylinux_2_17_x86_64.whl":native[tag],
        "protobuf-5.29.6-cp38-abi3-manylinux2014_x86_64.whl":"e3387f44798ac1106af0233c04fb8abf543772ff241169946f698b3a9a3d3ab9",
        "typing_extensions-4.16.0-py3-none-any.whl":"481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8",
    }
    for name, digest in files.items():
        with (root/"wheels"/name).open("rb") as stream:
            data = stream.read(16 * 1024 * 1024)
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Invalid wheel")
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            archive.extractall(directory)
    sys.path.insert(1, directory)

with tempfile.TemporaryDirectory(prefix="warlord-") as directory:
    if can_unpack():
        try:
            unpack(directory)
        except (OSError, ValueError, zipfile.BadZipFile):
            print("Bundled wheels missing or invalid. / Проверь архив. / Archiv prüfen.", file=sys.stderr)
    if Instruments().snapshot()["available"]:
        print("Game Telemetry ready. / Модуль телеметрии готов. / Telemetriemodul bereit.")
    else:
        print("Training only. / Только тренировка. / Nur Training.")
        print("Optional Game Telemetry setup in a private environment:")
        print("  python3 -m venv .venv")
        print("  .venv/bin/python -m pip install --only-binary=:all: -r requirements.txt")
        print("  .venv/bin/python main.py")
    if mode == ["--test"]:
        import asyncio
        from selftest import exercise
        asyncio.run(exercise())
    elif mode == ["--check"]:
        Identity()
        print("OK / Local checks passed. / Проверка завершена. / Lokaler Test bestanden.")
    else:
        print("Keep terminal open. / Не закрывай терминал. / Terminal offen lassen.  Ctrl+C = stop", flush=True)
        sys.argv = ["main.py"] + mode
        runpy.run_path(str(root/"main.py"), run_name="__main__")
PY
)
exec "$py" -I -B -c "$launcher" "$@"
