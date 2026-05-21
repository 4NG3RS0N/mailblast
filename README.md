# ✉ MailBlast

> **Bulk Email Sender** — Beautiful GUI · HTML Templates · Mail-Merge · 4 Themes · Cross-Platform

MailBlast is a desktop bulk email sender built with **Python + Eel** (a lightweight Electron alternative). It gives you a polished browser-based GUI to compose HTML letters, manage recipient lists, configure SMTP, and send thousands of personalized emails — all from your own machine.

---

## ✨ Features

| Feature | Details |
|---|---|
| 🎨 **4 Color Themes** | Monokai · Cyberpunk · Black · White — live-switch in one click |
| 📧 **HTML Letter Editor** | Write full HTML emails with live preview |
| 🔀 **Mail-Merge** | Use `{MAIL}` anywhere in subject or body — auto-replaced per recipient |
| 👥 **Flexible Recipient Input** | Paste emails, import `.txt` lists, import `.csv` files |
| ⚙ **SMTP Configuration** | TLS/SSL, presets for Gmail, Outlook, SendGrid, Mailgun, SES & more |
| 📊 **Live Progress** | Real-time send counter, success/fail stats, cancellable |
| 💾 **Template Library** | Save & load HTML letter templates to/from `templates/` |
| 📋 **Send History Logs** | Persistent JSON log of every campaign |
| 🖥 **Cross-Platform** | Windows 10/11 & Linux (Ubuntu, Fedora, Arch…) |

---

## 📁 Project Structure

```
mailblast/
│
├── app.py                 # Python backend (Eel, SMTP, file I/O)
├── requirements.txt       # Python dependencies
├── mailblast.sh           # Linux/macOS launcher
├── mailblast.bat          # Windows launcher (double-click)
│
├── web/                   # Frontend (HTML + CSS + JS — served by Eel)
│   ├── index.html         # Main app shell
│   ├── css/
│   │   ├── themes.css     # CSS variable definitions for all 4 themes
│   │   └── app.css        # Full application styles
│   └── js/
│       └── app.js         # Frontend logic, Eel bridge calls
│
├── templates/             # Your saved HTML letter templates (.html)
│   └── example-newsletter.html
│
├── lists/                 # Recipient list files
│   ├── example-list.txt   # One email per line
│   └── example-list.csv   # CSV with email column
│
├── config.json            # Auto-created: stores SMTP settings & theme
└── send_log.json          # Auto-created: campaign history
```

---

## 🚀 Installation

### 🟢 Beginner Guide (Windows)

1. **Install Python**
   - Download from [python.org/downloads](https://www.python.org/downloads/)
   - During install, **check "Add Python to PATH"** ✅
   - Verify: open Command Prompt → type `python --version`

2. **Download MailBlast**
   - Download the ZIP and extract it anywhere (e.g. your Desktop)

3. **Launch MailBlast**
   - Open the `mailblast/` folder
   - **Double-click `mailblast.bat`**
   - The first run installs dependencies automatically (~30 seconds)
   - A browser window will open with the app ✉

> **First-time only:** Windows may show a "Windows protected your PC" popup.  
> Click **"More info"** → **"Run anyway"** — this is normal for unsigned batch files.

---

### 🟢 Beginner Guide (Linux)

1. **Check Python** (most distros include it):
   ```bash
   python3 --version
   ```
   If not installed:
   ```bash
   # Ubuntu / Debian
   sudo apt install python3 python3-pip python3-venv

   # Fedora
   sudo dnf install python3

   # Arch
   sudo pacman -S python
   ```

2. **Download & extract** MailBlast, then open a terminal in that folder:
   ```bash
   cd mailblast/
   ```

3. **Run the launcher:**
   ```bash
   bash mailblast.sh
   ```
   The script installs all Python dependencies in a virtual environment on the first run, then launches the app.

---

### ⚡ Advanced Setup

#### Manual installation (all platforms)

```bash
# 1. Clone or download
git clone https://github.com/yourname/mailblast.git
cd mailblast

# 2. Create virtual environment
python3 -m venv .venv

# 3. Activate it
#    Linux/macOS:
source .venv/bin/activate
#    Windows PowerShell:
.venv\Scripts\Activate.ps1
#    Windows CMD:
.venv\Scripts\activate.bat

# 4. Install dependencies
pip install -r requirements.txt

# 5. Run
python app.py
```

#### Running without a browser window (headless / server)

By default Eel opens a browser window. To force Chrome/Chromium:
```bash
python app.py --chrome
```

To change the port (default 8686):
Edit `app.py` line near the bottom:
```python
port = 8686   # ← change this
```

#### Using a system-wide Python (no venv)

```bash
pip install --user eel bottle gevent geventwebsocket
python app.py
```

#### Windows PowerShell (no bat file)

```powershell
cd mailblast
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

---

## ⚙ SMTP Setup

Go to the **SMTP** tab and fill in your server details.

### Common Providers

| Provider | Host | Port | Auth |
|---|---|---|---|
| **Gmail** | `smtp.gmail.com` | 587 | Use an [App Password](https://myaccount.google.com/apppasswords) |
| **Outlook / Hotmail** | `smtp.office365.com` | 587 | Your Microsoft password |
| **Yahoo** | `smtp.mail.yahoo.com` | 587 | App Password |
| **SendGrid** | `smtp.sendgrid.net` | 587 | API Key as password |
| **Mailgun** | `smtp.mailgun.org` | 587 | Mailgun SMTP credentials |
| **Amazon SES** | `email-smtp.us-east-1.amazonaws.com` | 587 | IAM SMTP credentials |

> **Gmail tip:** Go to Google Account → Security → 2-Step Verification → App Passwords → create one for "Mail".

---

## 📬 Using Mail-Merge

Use the special tag **`{MAIL}`** anywhere in your letter or subject:

```html
<h1>Hello {MAIL}!</h1>
<p>This message was sent to {MAIL}. Thank you for subscribing.</p>
```

MailBlast replaces `{MAIL}` with each recipient's email address when sending.

**In the subject too:**
```
Hello {MAIL}, your exclusive offer is here
```

---

## 📄 Recipient List Formats

**Plain text (`.txt`)** — one email per line:
```
alice@example.com
bob@example.com
carol@company.org
```

**CSV (`.csv`)** — MailBlast auto-detects email columns:
```csv
name,email,city
Alice,alice@example.com,Paris
Bob,bob@example.com,London
```

**Pasting** — Paste directly into the Recipients tab. Accepts newlines, commas, and semicolons.

---

## 🎨 Themes

Switch themes anytime using the swatch buttons in the sidebar:

| Theme | Character |
|---|---|
| 🟩 **Monokai** | Dark amber/green — classic code editor feel |
| 🔵 **Cyberpunk** | Neon teal + magenta on deep black |
| ⬛ **Black** | Pure dark minimalism |
| ⬜ **White** | Clean light mode, blue accents |

Your theme preference is saved automatically.

---

## 🛡 Ethical Use

MailBlast is intended for:
- Sending newsletters to **opted-in subscribers**
- Internal company communications
- Transactional email testing
- Personal projects

**Always comply with:**
- [CAN-SPAM Act](https://www.ftc.gov/tips-advice/business-center/guidance/can-spam-act-compliance-guide-business) (US)
- [GDPR](https://gdpr.eu/) (EU)
- Your email provider's Terms of Service

Include an unsubscribe link in your letters. Do not use MailBlast to send unsolicited email.

---

## 🔧 Troubleshooting

**"Module not found: eel"**
```bash
pip install eel bottle gevent geventwebsocket
```

**Gmail "Application-specific password required"**
→ Enable 2FA on your Google account, then generate an App Password.

**Port already in use**
→ Change `port = 8686` in `app.py` to any free port.

**Browser doesn't open**
→ Eel will fall back to your default browser. Manually open `http://localhost:8686`

**Windows: "python is not recognized"**
→ Reinstall Python and check "Add to PATH" during setup.

---

## 📜 License

MIT License — free for personal and commercial use.

---

<p align="center">Built with ❤ by Saad using Python · Eel · HTML/CSS/JS</p>
