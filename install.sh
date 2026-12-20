#!/bin/sh
# Christmas for Claude Code: installs the mod and turns on fullscreen (for the snow).
# macOS, Linux and WSL:
#   curl -fsSL https://raw.githubusercontent.com/AbdoKnbGit/claude-code-christmas/main/install.sh | sh
set -e

if ! command -v claude >/dev/null 2>&1; then
  echo "Claude Code isn't installed yet: https://claude.com/claude-code"
  exit 1
fi

echo "🎄 Installing Christmas for Claude Code..."
claude plugin marketplace add AbdoKnbGit/claude-code-christmas >/dev/null 2>&1 || true
claude plugin marketplace update christmas-snow-theme >/dev/null 2>&1 || true
claude plugin install christmas-snow-theme@christmas-snow-theme >/dev/null 2>&1 || true
# Already installed? Bring it to the latest version.
claude plugin update christmas-snow-theme@christmas-snow-theme >/dev/null 2>&1 || true

# Fullscreen, so snow can fall across the whole window. A choice you already made stays.
dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
file="$dir/settings.json"
mkdir -p "$dir"
if [ ! -s "$file" ] || grep -Eq '^[[:space:]]*\{[[:space:]]*\}[[:space:]]*$' "$file"; then
  printf '{\n  "tui": "fullscreen"\n}\n' > "$file"
elif ! grep -q '"tui"' "$file"; then
  cp "$file" "$file.before-christmas"
  awk 'done != 1 && /\{/ { sub(/\{/, "{\n  \"tui\": \"fullscreen\","); done = 1 } { print }' "$file.before-christmas" > "$file"
fi

if claude plugin list 2>/dev/null | grep -q christmas-snow-theme; then
  echo "✅ Done! Open Claude Code and try: /christmas demo christmas"
else
  echo "Something went wrong. Try: claude plugin install christmas-snow-theme@christmas-snow-theme"
  exit 1
fi
