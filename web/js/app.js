/**
 * MailBlast – Frontend Application Logic
 * Communicates with Python backend via Eel
 */

// ── State ─────────────────────────────────────────────────────────────────────
const state = {
  recipients: [],
  config: {},
  isSending: false,
  previewMode: false,
  modalCallback: null,
  selectedModalItem: null,
  sendStats: { sent: 0, success: 0, failed: 0, total: 0 }
};

// ── Boot ──────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  const cfg = await eel.get_config()();
  state.config = cfg;
  applyConfigToUI(cfg);
  setTheme(cfg.theme || 'monokai');
  updateRecipientDisplay();
  refreshLogs();
});

// ── Theme ─────────────────────────────────────────────────────────────────────
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  state.config.theme = theme;
  saveConfigQuiet();
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
}

// ── Tab switching ─────────────────────────────────────────────────────────────
const tabTitles = {
  compose: 'Compose Letter',
  recipients: 'Recipients',
  smtp: 'SMTP Configuration',
  logs: 'Send History'
};

function switchTab(name) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(`tab-${name}`).classList.add('active');
  document.querySelector(`[data-tab="${name}"]`).classList.add('active');
  document.getElementById('topbarTitle').textContent = tabTitles[name];
  if (name === 'logs') refreshLogs();
}

// ── Config ────────────────────────────────────────────────────────────────────
function applyConfigToUI(cfg) {
  setVal('smtpHost', cfg.smtp_host);
  setVal('smtpPort', cfg.smtp_port);
  setVal('smtpUser', cfg.smtp_user);
  setVal('smtpPass', cfg.smtp_pass);
  setVal('fromName', cfg.from_name);
  setVal('delayMs',  cfg.delay_ms);
  document.getElementById('useTls').checked = !!cfg.use_tls;
  document.getElementById('useSsl').checked = !!cfg.use_ssl;
}

function readConfigFromUI() {
  return {
    smtp_host: getVal('smtpHost'),
    smtp_port: parseInt(getVal('smtpPort')) || 587,
    smtp_user: getVal('smtpUser'),
    smtp_pass: getVal('smtpPass'),
    from_name: getVal('fromName'),
    delay_ms:  parseInt(getVal('delayMs')) || 500,
    use_tls:   document.getElementById('useTls').checked,
    use_ssl:   document.getElementById('useSsl').checked,
    theme:     state.config.theme || 'monokai'
  };
}

async function saveConfig() {
  const cfg = readConfigFromUI();
  state.config = cfg;
  const result = await eel.save_config(cfg)();
  showAlert('smtpAlert', result.ok, result.ok ? 'Settings saved.' : result.message);
  toast(result.ok ? 'Settings saved ✓' : 'Save failed: ' + result.message, result.ok ? 'ok' : 'error');
}

async function saveConfigQuiet() {
  const cfg = readConfigFromUI ? readConfigFromUI() : state.config;
  if (cfg) await eel.save_config(cfg)();
}

// ── SMTP Presets ──────────────────────────────────────────────────────────────
const presets = {
  gmail:    { host: 'smtp.gmail.com',         port: 587, tls: true,  ssl: false },
  outlook:  { host: 'smtp.office365.com',     port: 587, tls: true,  ssl: false },
  yahoo:    { host: 'smtp.mail.yahoo.com',    port: 587, tls: true,  ssl: false },
  sendgrid: { host: 'smtp.sendgrid.net',      port: 587, tls: true,  ssl: false },
  mailgun:  { host: 'smtp.mailgun.org',       port: 587, tls: true,  ssl: false },
  ses:      { host: 'email-smtp.us-east-1.amazonaws.com', port: 587, tls: true, ssl: false }
};

function applyPreset(name) {
  const p = presets[name];
  if (!p) return;
  setVal('smtpHost', p.host);
  setVal('smtpPort', p.port);
  document.getElementById('useTls').checked = p.tls;
  document.getElementById('useSsl').checked = p.ssl;
  toast(`Applied ${name} preset`, 'ok');
}

// ── Test connection ────────────────────────────────────────────────────────────
async function testConnection() {
  const cfg = readConfigFromUI();
  setPill('Testing…', 'sending');
  const result = await eel.test_connection(cfg)();
  setPill('Ready', '');
  showAlert('smtpAlert', result.ok, result.message);
  toast(result.message, result.ok ? 'ok' : 'error');
}

// ── Recipients ────────────────────────────────────────────────────────────────
async function parseEmails() {
  const raw = getVal('rawEmails');
  const emails = await eel.parse_recipients(raw)();
  mergeRecipients(emails);
  setVal('rawEmails', '');
  toast(`Added ${emails.length} addresses`, 'ok');
}

function mergeRecipients(newEmails) {
  const existing = new Set(state.recipients);
  let added = 0;
  newEmails.forEach(e => { if (!existing.has(e)) { state.recipients.push(e); added++; } });
  updateRecipientDisplay();
  return added;
}

function removeRecipient(email) {
  state.recipients = state.recipients.filter(e => e !== email);
  updateRecipientDisplay();
}

function clearRecipients() {
  state.recipients = [];
  updateRecipientDisplay();
  toast('Recipients cleared', 'warn');
}

function updateRecipientDisplay() {
  const list = document.getElementById('recipientList');
  const badge = document.getElementById('rcptBadge');
  const count = document.getElementById('recipientCount');
  const n = state.recipients.length;

  badge.textContent = n;
  count.textContent = `${n} recipient${n !== 1 ? 's' : ''}`;
  document.getElementById('statTotal').textContent = n;

  if (n === 0) {
    list.innerHTML = '<div class="empty-state">No recipients added yet.</div>';
    return;
  }

  list.innerHTML = state.recipients.map(e => `
    <div class="rcpt-chip">
      ${escapeHtml(e)}
      <button class="rcpt-chip-remove" onclick="removeRecipient('${escapeHtml(e)}')" title="Remove">×</button>
    </div>
  `).join('');
}

async function importFile(type) {
  // Ask Python for list of files from lists/ folder
  const files = await eel.list_list_files()();
  const filtered = files.filter(f => f.endsWith('.' + type));

  showModal(
    `Import .${type.toUpperCase()} File`,
    `<p style="margin-bottom:12px;font-size:0.8rem">Select a file from the <code>lists/</code> folder, or enter a full path below.</p>
     <div class="modal-list" id="filePickList">
       ${filtered.length
         ? filtered.map(f => `<div class="modal-item" onclick="selectModalItem(this,'${escapeHtml(f)}')">${escapeHtml(f)}</div>`).join('')
         : '<div class="empty-state">No files found in lists/</div>'
       }
     </div>
     <input type="text" id="customFilePath" class="field-input" style="margin-top:10px" placeholder="Or type a full path…" />`,
    async () => {
      const path = state.selectedModalItem || getVal('customFilePath');
      if (!path) { toast('No file selected', 'error'); return; }
      const fn = type === 'csv' ? eel.import_csv_file : eel.import_txt_file;
      const result = await fn(path)();
      if (result.ok) {
        const added = mergeRecipients(result.emails);
        toast(result.message, 'ok');
        closeModal();
        switchTab('recipients');
      } else {
        toast('Import failed: ' + result.message, 'error');
      }
    }
  );
}

// ── Editor / Preview ──────────────────────────────────────────────────────────
function togglePreview() {
  state.previewMode = !state.previewMode;
  const editor = document.getElementById('htmlEditor');
  const frame  = document.getElementById('previewFrame');
  if (state.previewMode) {
    editor.classList.add('hidden');
    frame.classList.remove('hidden');
    const html = editor.value;
    const preview = html.replace(/{MAIL}/g, 'preview@example.com');
    frame.srcdoc = preview;
  } else {
    editor.classList.remove('hidden');
    frame.classList.add('hidden');
  }
}

function insertMergeTag() {
  const editor = document.getElementById('htmlEditor');
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const text = editor.value;
  editor.value = text.slice(0, start) + '{MAIL}' + text.slice(end);
  editor.selectionStart = editor.selectionEnd = start + 6;
  editor.focus();
}

async function loadTemplateDialog() {
  const files = await eel.list_template_files()();
  showModal(
    'Load Template',
    `<div class="modal-list" id="tmplPickList">
       ${files.length
         ? files.map(f => `<div class="modal-item" onclick="selectModalItem(this,'${escapeHtml(f)}')">${escapeHtml(f)}</div>`).join('')
         : '<div class="empty-state">No templates found in templates/</div>'
       }
     </div>
     <input type="text" id="customTmplPath" class="field-input" style="margin-top:10px" placeholder="Or type a full path…" />`,
    async () => {
      const path = state.selectedModalItem || getVal('customTmplPath');
      if (!path) { toast('No file selected', 'error'); return; }
      const result = await eel.load_template_file(path)();
      if (result.ok) {
        document.getElementById('htmlEditor').value = result.content;
        toast('Template loaded ✓', 'ok');
        closeModal();
      } else {
        toast('Load failed: ' + result.message, 'error');
      }
    }
  );
}

async function saveTemplateDialog() {
  showModal(
    'Save Template',
    `<p style="margin-bottom:10px;font-size:0.8rem">File will be saved in the <code>templates/</code> folder.</p>
     <input type="text" id="saveTmplName" class="field-input" placeholder="my-letter.html" />`,
    async () => {
      let name = getVal('saveTmplName').trim();
      if (!name) { toast('Enter a file name', 'error'); return; }
      if (!name.endsWith('.html')) name += '.html';
      const content = document.getElementById('htmlEditor').value;
      const result = await eel.save_template_file(`templates/${name}`, content)();
      if (result.ok) {
        toast(`Saved as ${name} ✓`, 'ok');
        closeModal();
      } else {
        toast('Save failed: ' + result.message, 'error');
      }
    }
  );
}

// ── Send ──────────────────────────────────────────────────────────────────────
async function startSend() {
  if (state.isSending) return;
  const cfg     = readConfigFromUI();
  const subject = getVal('subject');
  const html    = document.getElementById('htmlEditor').value;
  const rcpts   = [...state.recipients];

  if (!rcpts.length) { toast('Add at least one recipient', 'error'); switchTab('recipients'); return; }
  if (!subject.trim()) { toast('Subject is required', 'error'); return; }
  if (!html.trim()) { toast('Letter body is empty', 'error'); return; }
  if (!cfg.smtp_host) { toast('Configure SMTP first', 'error'); switchTab('smtp'); return; }

  // Reset stats
  state.sendStats = { sent: 0, success: 0, failed: 0, total: rcpts.length };
  updateStatsUI();
  clearLogFeed();
  addLogEntry(`Starting send to ${rcpts.length} recipients…`, 'muted');

  const result = await eel.start_send(cfg, subject, html, rcpts)();
  if (!result.ok) { toast(result.message, 'error'); return; }

  state.isSending = true;
  setPill('Sending…', 'sending');
  document.getElementById('btnSend').disabled = true;
  document.getElementById('btnCancel').classList.remove('hidden');
}

async function cancelSend() {
  await eel.cancel_send()();
  toast('Cancellation requested', 'warn');
}

// Called from Python via eel
eel.expose(onProgress);
function onProgress(sent, total, success, failed, status) {
  state.sendStats = { sent, total, success, failed };
  updateStatsUI();

  const pct = total > 0 ? Math.round((sent / total) * 100) : 0;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('progressPct').textContent = pct + '%';

  const isOk = status === 'ok';
  const isCancel = status === 'cancelled';
  const cls = isOk ? 'ok' : (isCancel ? 'warn' : 'error');

  if (isCancel) {
    addLogEntry('Cancelled by user.', 'warn');
    return;
  }

  const last = state.recipients[sent - 1] || '';
  addLogEntry(`[${sent}/${total}] ${last} — ${status}`, cls);
}

eel.expose(onSendComplete);
function onSendComplete(success, failed, total) {
  state.isSending = false;
  document.getElementById('btnSend').disabled = false;
  document.getElementById('btnCancel').classList.add('hidden');

  const msg = `Done: ${success} sent, ${failed} failed`;
  setPill(msg, failed > 0 ? 'error' : 'done');
  toast(msg, failed > 0 ? 'warn' : 'ok');

  // Log to disk
  eel.append_log({
    subject: getVal('subject'),
    total, success, failed,
    recipients_count: state.recipients.length
  })();
}

function updateStatsUI() {
  const { sent, success, failed, total } = state.sendStats;
  document.getElementById('statSent').textContent = sent;
  document.getElementById('statSuccess').textContent = success;
  document.getElementById('statFailed').textContent = failed;
  document.getElementById('statTotal').textContent = total || state.recipients.length;
}

// ── Logs ──────────────────────────────────────────────────────────────────────
async function refreshLogs() {
  const logs = await eel.get_logs()();
  const tbody = document.getElementById('logTableBody');
  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No logs yet.</td></tr>';
    return;
  }
  tbody.innerHTML = [...logs].reverse().map(l => `
    <tr>
      <td>${escapeHtml(l.timestamp ? l.timestamp.slice(0,19).replace('T',' ') : '')}</td>
      <td>${escapeHtml(l.subject || '')}</td>
      <td>${l.total || 0}</td>
      <td style="color:var(--success)">${l.success || 0}</td>
      <td style="color:var(--danger)">${l.failed || 0}</td>
    </tr>
  `).join('');
}

// ── Log feed ──────────────────────────────────────────────────────────────────
function addLogEntry(msg, cls = '') {
  const feed = document.getElementById('logFeed');
  const el = document.createElement('div');
  el.className = `log-entry ${cls}`;
  el.textContent = msg;
  feed.appendChild(el);
  feed.scrollTop = feed.scrollHeight;
  // Keep max 200 entries
  while (feed.children.length > 200) feed.removeChild(feed.firstChild);
}

function clearLogFeed() {
  document.getElementById('logFeed').innerHTML = '';
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function showModal(title, bodyHtml, onConfirm) {
  state.selectedModalItem = null;
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalConfirm').onclick = onConfirm;
  document.getElementById('modalOverlay').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
  state.selectedModalItem = null;
}

function selectModalItem(el, value) {
  document.querySelectorAll('.modal-item').forEach(i => i.classList.remove('selected'));
  el.classList.add('selected');
  state.selectedModalItem = value;
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function toast(msg, type = '') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Alert ─────────────────────────────────────────────────────────────────────
function showAlert(id, ok, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `alert ${ok ? 'ok' : 'error'}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 5000);
}

// ── Status pill ───────────────────────────────────────────────────────────────
function setPill(text, cls) {
  const pill = document.getElementById('statusPill');
  pill.textContent = text;
  pill.className = `status-pill ${cls}`;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}
function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val ?? '';
}
function escapeHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}
