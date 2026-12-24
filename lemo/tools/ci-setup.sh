#!/usr/bin/env bash
# Sets up a GitHub machine for "Render Lemo (parallel)": ffmpeg, the Lemo-Opuscar library, the browser, the queue tool.
#   bash lemo/tools/ci-setup.sh ffmpeg | lib | browser | queue ...      (any of them, in order)
# Why: Ubuntu's download server (azure.archive.ubuntu.com) is sometimes extremely slow. On 2026-12-24 it held one machine, and then
# a whole run, for 18 minutes while installing ffmpeg. So ffmpeg comes from GitHub, and every download has a time limit and a second source.
set -euo pipefail
ROOT="$PWD"
try() { timeout 120 "$@" || { echo "slow or failed, again: $*"; sleep 3; timeout 240 "$@"; }; }
apt_other_mirror() {   # stop a stuck apt, then use Ubuntu's main server instead of the Azure copy
  sudo pkill -x apt-get || true; sleep 2; sudo dpkg --configure -a || true
  sudo sed -i 's#azure\.archive\.ubuntu\.com#archive.ubuntu.com#g' /etc/apt/apt-mirrors.txt /etc/apt/sources.list /etc/apt/sources.list.d/* 2>/dev/null || true
}
for what in "$@"; do t=$SECONDS; case "$what" in
  ffmpeg)
    if ! command -v ffmpeg >/dev/null; then
      d=$(mktemp -d)
      if curl -sSfL --retry 2 --max-time 120 https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz | tar xJ -C "$d" --strip-components=1; then
        sudo install "$d/bin/ffmpeg" "$d/bin/ffprobe" /usr/local/bin/
      else sudo apt-get update -q && sudo apt-get install -y -q ffmpeg; fi
      rm -rf "$d"
    fi; ffmpeg -version | head -1;;
  lib)
    git init -q lemo-lib; try git -C lemo-lib fetch -q --depth 1 "$LEMO_REPO" "$LEMO_SHA"; git -C lemo-lib checkout -q FETCH_HEAD;;
  browser)
    cd "$ROOT/lemo-lib"; try npm ci --no-audit --no-fund --loglevel=error
    timeout 100 node node_modules/playwright-core/cli.js install --with-deps chromium-headless-shell || {
      echo "the browser took too long: other Ubuntu server"; apt_other_mirror; timeout 240 node node_modules/playwright-core/cli.js install --with-deps chromium-headless-shell; }
    cd "$ROOT";;
  queue) try npm ci --prefix lemo/tools --no-audit --no-fund --loglevel=error;;
  *) echo "unknown: $what"; exit 2;;
esac; echo "setup $what: $((SECONDS - t)) s"; done
