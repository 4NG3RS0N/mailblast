"""
MailBlast - Bulk Email Sender
Main application entry point using Eel for the GUI.
"""

import eel
import smtplib
import ssl
import csv
import json
import os
import re
import time
import threading
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from pathlib import Path
from datetime import datetime

# ── Eel init ──────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent
WEB_DIR  = BASE_DIR / "web"
CONFIG_FILE = BASE_DIR / "config.json"

eel.init(str(WEB_DIR))

# ── Config persistence ────────────────────────────────────────────────────────
DEFAULT_CONFIG = {
    "smtp_host": "",
    "smtp_port": 587,
    "smtp_user": "",
    "smtp_pass": "",
    "use_tls":   True,
    "use_ssl":   False,
    "from_name": "",
    "theme":     "monokai",
    "delay_ms":  500
}

def load_config() -> dict:
    if CONFIG_FILE.exists():
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return {**DEFAULT_CONFIG, **data}
        except Exception:
            pass
    return DEFAULT_CONFIG.copy()

def save_config_to_disk(cfg: dict):
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2)

# ── Exposed Eel functions ─────────────────────────────────────────────────────

@eel.expose
def get_config():
    return load_config()

@eel.expose
def save_config(cfg: dict):
    save_config_to_disk(cfg)
    return {"ok": True}

@eel.expose
def test_connection(cfg: dict):
    """Test SMTP connection without sending."""
    try:
        context = ssl.create_default_context()
        port = int(cfg.get("smtp_port", 587))
        host = cfg["smtp_host"]
        user = cfg.get("smtp_user", "")
        pwd  = cfg.get("smtp_pass", "")

        if cfg.get("use_ssl"):
            server = smtplib.SMTP_SSL(host, port, context=context, timeout=10)
        else:
            server = smtplib.SMTP(host, port, timeout=10)
            if cfg.get("use_tls"):
                server.starttls(context=context)

        if user and pwd:
            server.login(user, pwd)
        server.quit()
        return {"ok": True, "message": "Connection successful ✓"}
    except Exception as e:
        return {"ok": False, "message": str(e)}

@eel.expose
def parse_recipients(raw_text: str):
    """Parse newline / comma / semicolon separated emails from text."""
    emails = []
    for token in re.split(r'[\n,;]+', raw_text):
        token = token.strip()
        if re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', token):
            emails.append(token)
    return list(dict.fromkeys(emails))  # deduplicate, preserve order

@eel.expose
def import_csv_file(path: str):
    """Read a CSV file and extract email addresses."""
    emails = []
    try:
        with open(path, newline='', encoding='utf-8-sig') as f:
            reader = csv.DictReader(f)
            for row in reader:
                for key, val in row.items():
                    if key and re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', str(val).strip()):
                        emails.append(val.strip())
    except Exception as e:
        return {"ok": False, "message": str(e), "emails": []}
    emails = list(dict.fromkeys(emails))
    return {"ok": True, "message": f"Imported {len(emails)} addresses", "emails": emails}

@eel.expose
def import_txt_file(path: str):
    """Read a plain-text mail list (one email per line)."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            raw = f.read()
        emails = []
        for line in raw.splitlines():
            line = line.strip()
            if re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', line):
                emails.append(line)
        emails = list(dict.fromkeys(emails))
        return {"ok": True, "message": f"Imported {len(emails)} addresses", "emails": emails}
    except Exception as e:
        return {"ok": False, "message": str(e), "emails": []}

@eel.expose
def load_template_file(path: str):
    """Load an HTML letter template from disk."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            return {"ok": True, "content": f.read()}
    except Exception as e:
        return {"ok": False, "message": str(e), "content": ""}

@eel.expose
def save_template_file(path: str, content: str):
    """Save HTML letter template to disk."""
    try:
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        return {"ok": True}
    except Exception as e:
        return {"ok": False, "message": str(e)}

@eel.expose
def list_template_files():
    """List .html templates in the templates/ folder."""
    tdir = BASE_DIR / "templates"
    tdir.mkdir(exist_ok=True)
    files = [str(p) for p in tdir.glob("*.html")]
    return files

@eel.expose
def list_list_files():
    """List .txt/.csv files in the lists/ folder."""
    ldir = BASE_DIR / "lists"
    ldir.mkdir(exist_ok=True)
    files = [str(p) for p in ldir.glob("*.txt")] + \
            [str(p) for p in ldir.glob("*.csv")]
    return files

# ── Sending engine ────────────────────────────────────────────────────────────
_send_cancel = threading.Event()

@eel.expose
def cancel_send():
    _send_cancel.set()
    return {"ok": True}

def _do_send(cfg: dict, subject: str, html_body: str, recipients: list, delay_s: float):
    """Background thread: send emails one by one, pushing progress via eel."""
    _send_cancel.clear()
    total   = len(recipients)
    success = 0
    failed  = 0

    try:
        context = ssl.create_default_context()
        port    = int(cfg.get("smtp_port", 587))
        host    = cfg["smtp_host"]
        user    = cfg.get("smtp_user", "")
        pwd     = cfg.get("smtp_pass", "")
        from_name = cfg.get("from_name", user)

        if cfg.get("use_ssl"):
            server = smtplib.SMTP_SSL(host, port, context=context, timeout=15)
        else:
            server = smtplib.SMTP(host, port, timeout=15)
            if cfg.get("use_tls"):
                server.starttls(context=context)

        if user and pwd:
            server.login(user, pwd)

        for idx, recipient in enumerate(recipients):
            if _send_cancel.is_set():
                eel.onProgress(idx, total, success, failed, "cancelled")()
                break

            # Mail-merge: replace {MAIL} with recipient address
            merged_html = html_body.replace("{MAIL}", recipient)
            merged_subj = subject.replace("{MAIL}", recipient)

            msg = MIMEMultipart("alternative")
            msg["Subject"] = merged_subj
            msg["From"]    = f"{from_name} <{user}>" if from_name else user
            msg["To"]      = recipient

            part = MIMEText(merged_html, "html", "utf-8")
            msg.attach(part)

            try:
                server.sendmail(user or recipient, recipient, msg.as_string())
                success += 1
                status = "ok"
            except Exception as e:
                failed += 1
                status = f"error: {e}"

            eel.onProgress(idx + 1, total, success, failed, status)()

            if delay_s > 0 and idx < total - 1:
                time.sleep(delay_s)

        try:
            server.quit()
        except Exception:
            pass

    except Exception as e:
        eel.onProgress(0, total, 0, total, f"fatal: {e}")()

    # Final summary
    eel.onSendComplete(success, failed, total)()

@eel.expose
def start_send(cfg: dict, subject: str, html_body: str, recipients: list):
    """Start the send process in a background thread."""
    if not recipients:
        return {"ok": False, "message": "No recipients provided."}
    if not subject.strip():
        return {"ok": False, "message": "Subject cannot be empty."}
    if not html_body.strip():
        return {"ok": False, "message": "Letter body cannot be empty."}
    if not cfg.get("smtp_host"):
        return {"ok": False, "message": "SMTP host is not configured."}

    delay_s = float(cfg.get("delay_ms", 500)) / 1000.0
    t = threading.Thread(
        target=_do_send,
        args=(cfg, subject, html_body, recipients, delay_s),
        daemon=True
    )
    t.start()
    return {"ok": True, "message": f"Sending to {len(recipients)} recipients…"}

@eel.expose
def get_log_path():
    log_path = BASE_DIR / "send_log.json"
    return str(log_path)

@eel.expose
def append_log(entry: dict):
    log_path = BASE_DIR / "send_log.json"
    logs = []
    if log_path.exists():
        try:
            with open(log_path, "r") as f:
                logs = json.load(f)
        except Exception:
            logs = []
    entry["timestamp"] = datetime.now().isoformat()
    logs.append(entry)
    with open(log_path, "w") as f:
        json.dump(logs[-500:], f, indent=2)   # keep last 500 entries
    return {"ok": True}

@eel.expose
def get_logs():
    log_path = BASE_DIR / "send_log.json"
    if log_path.exists():
        try:
            with open(log_path, "r") as f:
                return json.load(f)
        except Exception:
            pass
    return []

# ── Launch ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import sys
    port = 8686
    size = (1280, 820)

    try:
        eel.start(
            "index.html",
            size=size,
            port=port,
            mode="chrome" if "--chrome" in sys.argv else "default",
            block=True
        )
    except (SystemExit, MemoryError, KeyboardInterrupt):
        pass
