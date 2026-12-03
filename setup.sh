#!/usr/bin/env bash
# Installs everything the agent box needs on Ubuntu 24.04.
# Runs as root: once from cloud-init on first boot, and again by hand to update.
set -euo pipefail

AGENT_USER=agent
AGENT_HOME=/home/$AGENT_USER
REPO_DIR="$(cd "$(dirname "$0")" && pwd)"

run_as_agent() {
  sudo -iu "$AGENT_USER" bash -lc "$1"
}

# agent-browser gives its Chrome download 120 s in total, too short for a slow line.
# Unzip Chrome for Testing (Stable) where agent-browser looks, so its install finds it.
CHROME_INFO_URL=https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json
CHROME_ZIP=/tmp/chrome-linux64.zip

place_chrome() {
  local home=$1 owner=$2 version=$3 url=$4
  local dir="$home/.agent-browser/browsers/chrome-$version"
  if [ -x "$dir/chrome-linux64/chrome" ]; then
    return
  fi
  if [ ! -f "$CHROME_ZIP" ]; then
    curl -fL --retry 3 -o "$CHROME_ZIP" "$url"
  fi
  install -d -o "$owner" -g "$owner" "$home/.agent-browser" "$home/.agent-browser/browsers"
  rm -rf "$dir"
  unzip -q "$CHROME_ZIP" -d "$dir"
  chown -R "$owner:$owner" "$dir"
}

echo "== System packages"
apt-get update
apt-get install -y ca-certificates curl git jq unzip build-essential

echo "== Tailscale"
if ! command -v tailscale >/dev/null; then
  curl -fsSL https://tailscale.com/install.sh | sh
fi

echo "== Node 24"
if ! node --version 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

echo "== GitHub CLI"
if ! command -v gh >/dev/null; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    -o /etc/apt/keyrings/githubcli-archive-keyring.gpg
  chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    > /etc/apt/sources.list.d/github-cli.list
  apt-get update
  apt-get install -y gh
fi

echo "== Keep user services running without a login (T3 Code runs as a systemd user service)"
loginctl enable-linger "$AGENT_USER"

echo "== Claude Code, OpenMausBot and T3 Code (latest) for $AGENT_USER"
if ! grep -qF '.local/bin' "$AGENT_HOME/.bashrc"; then
  echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$AGENT_HOME/.bashrc"
fi
# npm 11.21+ skips install scripts unless allowed; Claude Code needs its postinstall.
run_as_agent 'npm install --global --prefix "$HOME/.local" --allow-scripts=@anthropic-ai/claude-code @anthropic-ai/claude-code@latest openmausbot@latest t3@latest'

echo "== Browser for OpenMausBot bots"
chrome_info=$(curl -fsSL "$CHROME_INFO_URL")
chrome_version=$(jq -r '.channels.Stable.version' <<<"$chrome_info")
chrome_url=$(jq -r '.channels.Stable.downloads.chrome[] | select(.platform == "linux64") | .url' <<<"$chrome_info")
place_chrome /root root "$chrome_version" "$chrome_url"
place_chrome "$AGENT_HOME" "$AGENT_USER" "$chrome_version" "$chrome_url"
rm -f "$CHROME_ZIP"
sudo -H npx --yes openmausbot@latest browser install --with-deps
run_as_agent '"$HOME/.local/bin/openmausbot" browser install'

echo "== Claude skills and settings"
install -d -o "$AGENT_USER" -g "$AGENT_USER" "$AGENT_HOME/.claude/skills"
# Copy skill by skill, so skills you add by hand are kept.
for skill in "$REPO_DIR"/claude/skills/*/; do
  rm -rf "$AGENT_HOME/.claude/skills/$(basename "$skill")"
  cp -R "$skill" "$AGENT_HOME/.claude/skills/"
done
# Settings are written once; later edits on the VM are kept.
if [ ! -f "$AGENT_HOME/.claude/settings.json" ]; then
  cp "$REPO_DIR/claude/settings.json" "$AGENT_HOME/.claude/settings.json"
fi
chown -R "$AGENT_USER:$AGENT_USER" "$AGENT_HOME/.claude"

echo "== Tailscale: let $AGENT_USER run tailscale without sudo"
tailscale set --operator="$AGENT_USER"

echo "== T3 Code service (LAN and tailnet only, no T3 Connect)"
if [ ! -f "$AGENT_HOME/.config/systemd/user/t3code.service" ]; then
  run_as_agent '"$HOME/.local/bin/t3" up --lan --no-connect --yes'
else
  echo "already installed"
fi

echo "== T3 Code over HTTPS on the tailnet (MCP sign-in needs https)"
if [ "$(tailscale status --json | jq -r .BackendState)" = "Running" ]; then
  tailscale serve --bg --https=443 http://127.0.0.1:3773
else
  echo "skipped: run 'sudo tailscale up', then setup.sh again"
fi

echo "== OpenMausBot service on the tailnet"
if [ -f /etc/systemd/system/openmausbot.service ]; then
  echo "already installed"
elif [ -f "$AGENT_HOME/.openmausbot/config.json" ]; then
  run_as_agent '"$HOME/.local/bin/openmausbot" service install --tailscale'
  install -m 644 "$AGENT_HOME/.openmausbot/openmausbot.service" /etc/systemd/system/openmausbot.service
  systemctl daemon-reload
  systemctl enable --now openmausbot
else
  echo "skipped: run 'openmausbot setup', then setup.sh again"
fi

echo "== Done. Next steps: see README.md (logins and pairing)."
