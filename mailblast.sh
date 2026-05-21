#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════════
#  MailBlast – Cross-Platform Setup & Launcher
#  Supports: Linux, macOS, Windows (Git Bash / WSL / MSYS2)
# ═══════════════════════════════════════════════════════════════════════════════

set -e

VENV_DIR=".venv"
PYTHON_MIN="3.9"

# ── Colors ─────────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

banner() {
  echo -e "${CYAN}"
  echo "  ╔════════════════════════════════════╗"
  echo "  ║        MailBlast  v1.0.0           ║"
  echo "  ║   Bulk Email Sender · Eel + Python  ║"
  echo "  ╚════════════════════════════════════╝"
  echo -e "${RESET}"
}

info()    { echo -e "${CYAN}[INFO]${RESET}  $*"; }
success() { echo -e "${GREEN}[OK]${RESET}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${RESET}  $*"; }
die()     { echo -e "${RED}[ERROR]${RESET} $*" >&2; exit 1; }

# ── Detect OS ─────────────────────────────────────────────────────────────────
detect_os() {
  case "$(uname -s 2>/dev/null)" in
    Linux*)  OS="linux";;
    Darwin*) OS="macos";;
    CYGWIN*|MINGW*|MSYS*) OS="windows";;
    *)
      if [[ -n "$WINDIR" ]]; then OS="windows"
      else OS="unknown"; fi
      ;;
  esac
  info "Detected OS: $OS"
}

# ── Find Python ────────────────────────────────────────────────────────────────
find_python() {
  for cmd in python3 python python3.12 python3.11 python3.10 python3.9; do
    if command -v "$cmd" &>/dev/null; then
      VER=$("$cmd" --version 2>&1 | awk '{print $2}')
      MAJOR=$(echo "$VER" | cut -d. -f1)
      MINOR=$(echo "$VER" | cut -d. -f2)
      if [[ "$MAJOR" -ge 3 && "$MINOR" -ge 9 ]]; then
        PYTHON="$cmd"
        success "Found Python $VER → $cmd"
        return
      fi
    fi
  done
  die "Python $PYTHON_MIN+ not found. Install from https://python.org and try again."
}

# ── Setup venv ────────────────────────────────────────────────────────────────
setup_venv() {
  if [[ -d "$VENV_DIR" ]]; then
    info "Virtual environment already exists. Skipping creation."
  else
    info "Creating virtual environment…"
    "$PYTHON" -m venv "$VENV_DIR"
    success "Virtual environment created."
  fi

  # Activate
  if [[ "$OS" == "windows" ]]; then
    VENV_PY="$VENV_DIR/Scripts/python.exe"
    VENV_PIP="$VENV_DIR/Scripts/pip.exe"
  else
    VENV_PY="$VENV_DIR/bin/python"
    VENV_PIP="$VENV_DIR/bin/pip"
  fi
}

# ── Install deps ──────────────────────────────────────────────────────────────
install_deps() {
  info "Upgrading pip…"
  "$VENV_PIP" install --upgrade pip --quiet

  info "Installing dependencies…"
  "$VENV_PIP" install eel bottle gevent geventwebsocket --quiet
  success "Dependencies installed."
}

# ── Run ───────────────────────────────────────────────────────────────────────
run_app() {
  info "Launching MailBlast…"
  "$VENV_PY" app.py "$@"
}

# ── Check mode ────────────────────────────────────────────────────────────────
MODE="${1:-run}"

banner
detect_os
find_python

case "$MODE" in
  install)
    setup_venv
    install_deps
    success "Installation complete! Run: bash mailblast.sh"
    ;;
  run|"")
    if [[ ! -d "$VENV_DIR" ]]; then
      warn "Virtual environment not found. Running install first…"
      setup_venv
      install_deps
    fi
    run_app "${@:2}"
    ;;
  *)
    echo "Usage: bash mailblast.sh [install|run]"
    ;;
esac
