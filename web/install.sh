#!/bin/sh
# North Pole installer for macOS.
# What it does, in order:
#   1. asks your name
#   2. downloads NorthPole-mac-<chip>.zip from the project's GitHub release and checks its SHA-256
#   3. puts NorthPole.app in ~/Applications (your own folder, no admin password)
#   4. saves your name and the office room key in ~/.northpole/config.json
#   5. starts the app (a snowflake appears in the menu bar)
# To remove it: menu bar snowflake -> "Uninstall North Pole…". It also removes itself after 26 December.
set -eu

REPO="aro-ch-18/Christmans-find"
BASE="${NP_BASE:-https://github.com/$REPO/releases/latest/download}"
ROOM="${1:-}"

if [ "$(uname -s)" != "Darwin" ]; then echo "This installer is for Mac. On Windows use the PowerShell command."; exit 1; fi
if ! printf '%s' "$ROOM" | grep -Eq '^[A-Za-z0-9_-]{43}$'; then
  echo "Missing or bad room key. Copy the command from your office link again."; exit 1
fi

CFG_DIR="$HOME/.northpole"
CFG="$CFG_DIR/config.json"

DEFAULT_NAME="$(id -F 2>/dev/null || whoami)"
NAME=""
if (: < /dev/tty) 2>/dev/null; then
  printf "Your name [%s]: " "$DEFAULT_NAME" > /dev/tty
  read -r NAME < /dev/tty || NAME=""
fi
[ -n "$NAME" ] || NAME="$DEFAULT_NAME"
# Keep it plain text: drop quotes, backslashes, angle brackets and control characters.
NAME="$(printf '%s' "$NAME" | LC_ALL=C tr -d '\000-\037"\\<>' )"

# Keep the same desk id on reinstall, so your place in the route stays.
DESK=""
if [ -f "$CFG" ]; then DESK="$(sed -n 's/.*"desk": *"\([A-Za-z0-9-]*\)".*/\1/p' "$CFG" | head -n 1)"; fi
[ -n "$DESK" ] || DESK="mac-$(LC_ALL=C tr -dc 'a-z0-9' < /dev/urandom | head -c 12)"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

case "$(uname -m)" in arm64) ZIP="NorthPole-mac-arm64.zip" ;; *) ZIP="NorthPole-mac-x64.zip" ;; esac
echo "Downloading North Pole…"
curl -fL --progress-bar -o "$TMP/$ZIP" "$BASE/$ZIP"
curl -fsSL -o "$TMP/SHA256SUMS" "$BASE/SHA256SUMS"
EXPECTED="$(grep " $ZIP\$" "$TMP/SHA256SUMS" | cut -d' ' -f1)"
ACTUAL="$(shasum -a 256 "$TMP/$ZIP" | cut -d' ' -f1)"
if [ -z "$EXPECTED" ] || [ "$EXPECTED" != "$ACTUAL" ]; then echo "Download check failed. Nothing was installed."; exit 1; fi

pkill -x NorthPole 2>/dev/null || true
mkdir -p "$HOME/Applications"
rm -rf "$HOME/Applications/NorthPole.app"
ditto -x -k "$TMP/$ZIP" "$HOME/Applications/"

mkdir -p "$CFG_DIR"
umask 077
cat > "$CFG" <<EOF
{
  "room": "$ROOM",
  "name": "$NAME",
  "desk": "$DESK",
  "mode": "overlay"
}
EOF

open "$HOME/Applications/NorthPole.app"
echo ""
echo "Done, $NAME! Look for the snowflake in your menu bar. Santa will visit your screen soon."
