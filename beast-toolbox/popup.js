'use strict';

/* ================= Storage (chrome.storage.local, localStorage fallback) ================= */
const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
const store = {
  get(keys) {
    if (hasChrome) return chrome.storage.local.get(keys);
    const out = {};
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v !== null) out[k] = JSON.parse(v);
    }
    return Promise.resolve(out);
  },
  set(obj) {
    if (hasChrome) return chrome.storage.local.set(obj);
    for (const k in obj) localStorage.setItem(k, JSON.stringify(obj[k]));
    return Promise.resolve();
  }
};

/* ================= Icons ================= */
const svg = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

const ICONS = {
  notes: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>'),
  todo: svg('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),
  words: svg('<path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>'),
  password: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.2"/>'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>'),
  color: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'),
  quote: svg('<path d="M7 7h4v4c0 3-1.5 5-4 6"/><path d="M14 7h4v4c0 3-1.5 5-4 6"/>'),
  emoji: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'),
  dark: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  water: svg('<path d="M12 2.7s-6 6.6-6 11.3a6 6 0 0 0 12 0c0-4.7-6-11.3-6-11.3z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  pipette: svg('<path d="M2 22l1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="M15 6l3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4z"/>'),
  refresh: svg('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>')
};

const TOOLS = [
  { id: 'notes',    name: 'Quick notes',        icon: ICONS.notes,    view: 'notes' },
  { id: 'todo',     name: 'To-do list',         icon: ICONS.todo,     view: 'todo' },
  { id: 'words',    name: 'Word counter',       icon: ICONS.words,    view: 'words' },
  { id: 'password', name: 'Password generator', icon: ICONS.password, view: 'password' },
  { id: 'timer',    name: 'Focus timer',        icon: ICONS.timer,    view: 'timer' },
  { id: 'color',    name: 'Color picker',       icon: ICONS.color,    view: 'color' },
  { id: 'quote',    name: 'Daily quote',        icon: ICONS.quote,    view: 'quote' },
  { id: 'emoji',    name: 'Emoji & symbols',    icon: ICONS.emoji,    view: 'emoji' },
  { id: 'dark',     name: 'Dark mode',          icon: ICONS.dark,     view: 'dark' },
  { id: 'water',    name: 'Water reminder',     icon: ICONS.water,    view: 'water' }
];

/* ================= Helpers ================= */
const $ = (id) => document.getElementById(id);

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
}

function confirmModal(title, text, okLabel = 'Confirm') {
  return new Promise((resolve) => {
    $('modalTitle').textContent = title;
    $('modalText').textContent = text;
    $('modalOk').textContent = okLabel;
    $('modal').classList.remove('hidden');
    const close = (val) => {
      $('modal').classList.add('hidden');
      $('modalOk').onclick = $('modalCancel').onclick = $('modal').onclick = null;
      document.removeEventListener('keydown', onKey);
      resolve(val);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    $('modalOk').onclick = () => close(true);
    $('modalCancel').onclick = () => close(false);
    $('modal').onclick = (e) => { if (e.target === $('modal')) close(false); };
    document.addEventListener('keydown', onKey);
    $('modalCancel').focus();
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

/* ================= Navigation ================= */
function showView(name, tool) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  $('view-' + name).classList.add('active');
  const isHome = name === 'home';
  $('backBtn').classList.toggle('hidden', isHome);
  $('subtitle').textContent = isHome ? '10 tools · one place' : tool.name;

  if (name === 'notes') $('noteArea').focus();
  if (name === 'todo') $('todoInput').focus();
  if (name === 'words') $('wcArea').focus();
  if (name === 'password') $('pwCopy').focus();
  if (name === 'quote') $('dqQuery').focus();
  if (name === 'emoji') $('emSearch').focus();
  if (name === 'soon') {
    $('soonIcon').innerHTML = tool.icon;
    $('soonTitle').textContent = tool.name;
  }
}

function renderGrid() {
  const grid = $('grid');
  TOOLS.forEach((tool, i) => {
    const btn = document.createElement('button');
    btn.className = 'tile';
    btn.innerHTML = `
      <span class="tile-icon">${tool.icon}</span>
      <span><span class="tile-name"></span><span class="tile-num">Tool ${i + 1}</span></span>`;
    btn.querySelector('.tile-name').textContent = tool.name;
    btn.addEventListener('click', () => showView(tool.view || 'soon', tool));
    grid.appendChild(btn);
  });
}

$('backBtn').addEventListener('click', () => showView('home'));

/* ================= Floating button toggle ================= */
async function initFloatToggle() {
  const { floatingButton } = await store.get(['floatingButton']);
  const on = floatingButton !== false; // default ON
  $('floatToggle').checked = on;
  if (floatingButton === undefined) store.set({ floatingButton: true });
  $('floatToggle').addEventListener('change', (e) => {
    store.set({ floatingButton: e.target.checked });
    toast(e.target.checked ? 'Floating button enabled' : 'Floating button disabled');
  });
}

/* ================= Tool 1: Quick notes ================= */
let noteTimer;
function updateNoteStats() {
  const text = $('noteArea').value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  $('noteStats').textContent =
    `${words} word${words === 1 ? '' : 's'} · ${chars} character${chars === 1 ? '' : 's'}`;
}
function setNoteStatus(saving) {
  const s = $('noteStatus');
  s.textContent = saving ? 'Saving…' : 'Saved ✓';
  s.classList.toggle('saving', saving);
}
function saveNote() {
  clearTimeout(noteTimer);
  return store.set({ quickNote: $('noteArea').value }).then(() => setNoteStatus(false));
}

async function initNotes() {
  const { quickNote = '' } = await store.get(['quickNote']);
  $('noteArea').value = quickNote;
  updateNoteStats();

  $('noteArea').addEventListener('input', () => {
    updateNoteStats();
    setNoteStatus(true);
    clearTimeout(noteTimer);
    noteTimer = setTimeout(saveNote, 400);
  });
  // Save immediately if the popup closes mid-typing
  window.addEventListener('blur', saveNote);
  window.addEventListener('pagehide', saveNote);

  $('noteCopy').addEventListener('click', async () => {
    const text = $('noteArea').value;
    if (!text) return toast('Nothing to copy');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      $('noteArea').select();
      document.execCommand('copy');
    }
    toast('Copied to clipboard');
  });

  $('noteClear').addEventListener('click', async () => {
    if (!$('noteArea').value) return toast('Note is already empty');
    const ok = await confirmModal('Clear note?', 'This will permanently delete your note.', 'Clear');
    if (!ok) return;
    $('noteArea').value = '';
    updateNoteStats();
    await saveNote();
    toast('Note cleared');
    $('noteArea').focus();
  });
}

/* ================= Tool 2: To-do list ================= */
let todos = [];
let filter = 'all';

const saveTodos = () => store.set({ todos });

function renderTodos() {
  const list = $('todoList');
  list.innerHTML = '';
  const shown = todos.filter((t) =>
    filter === 'all' ? true : filter === 'active' ? !t.done : t.done
  );

  if (!shown.length) {
    const msg = {
      all: 'No tasks yet. Add your first one above.',
      active: 'Nothing active. Nice work!',
      done: 'No completed tasks yet.'
    }[filter];
    list.innerHTML = `<li class="empty">${msg}</li>`;
  }

  shown.forEach((t) => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (t.done ? ' done' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'check';
    cb.checked = t.done;
    cb.addEventListener('change', () => {
      t.done = cb.checked;
      saveTodos();
      renderTodos();
    });

    const span = document.createElement('span');
    span.className = 'todo-text';
    span.textContent = t.text;

    const del = document.createElement('button');
    del.className = 'del-btn';
    del.title = 'Delete task';
    del.innerHTML = ICONS.trash;
    del.addEventListener('click', () => {
      todos = todos.filter((x) => x.id !== t.id);
      saveTodos();
      renderTodos();
    });

    li.append(cb, span, del);
    list.appendChild(li);
  });

  const left = todos.filter((t) => !t.done).length;
  $('todoCount').innerHTML = `<strong>${left}</strong> task${left === 1 ? '' : 's'} left`;
  $('clearDone').classList.toggle('hidden', !todos.some((t) => t.done));
}

async function initTodos() {
  const data = await store.get(['todos']);
  todos = Array.isArray(data.todos) ? data.todos : [];
  renderTodos();

  $('todoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('todoInput').value.trim();
    if (!text) return;
    todos.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, done: false });
    $('todoInput').value = '';
    if (filter === 'done') setFilter('all');
    saveTodos();
    renderTodos();
  });

  $('filters').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (btn) setFilter(btn.dataset.filter);
  });

  $('clearDone').addEventListener('click', async () => {
    const n = todos.filter((t) => t.done).length;
    const ok = await confirmModal('Clear completed?', `Remove ${n} completed task${n === 1 ? '' : 's'}?`, 'Clear');
    if (!ok) return;
    todos = todos.filter((t) => !t.done);
    saveTodos();
    renderTodos();
    toast('Completed tasks cleared');
  });
}

function setFilter(f) {
  filter = f;
  document.querySelectorAll('#filters .chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === f));
  renderTodos();
}

/* ================= Tool 3: Word counter ================= */
const WPM = 200;
let wcTimer;

function updateWordStats() {
  const text = $('wcArea').value;
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const chars = text.length;
  const charsNs = text.replace(/\s/g, '').length;
  const sentences = trimmed
    ? trimmed.split(/[.!?…]+(?=\s|$)/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length
    : 0;
  const paras = trimmed ? text.split(/\n+/).filter((p) => p.trim()).length : 0;

  const secs = Math.round((words / WPM) * 60);
  let read;
  if (words === 0) read = '0 min';
  else if (secs < 60) read = `${secs} sec`;
  else {
    const m = Math.floor(secs / 60), s = secs % 60;
    read = s ? `${m}m ${s}s` : `${m} min`;
  }

  const fmt = (n) => n.toLocaleString();
  $('wcWords').textContent = fmt(words);
  $('wcChars').textContent = fmt(chars);
  $('wcCharsNs').textContent = fmt(charsNs);
  $('wcSentences').textContent = fmt(sentences);
  $('wcParas').textContent = fmt(paras);
  $('wcRead').textContent = read;
}

async function initWords() {
  const { wordCounterText = '' } = await store.get(['wordCounterText']);
  $('wcArea').value = wordCounterText;
  updateWordStats();

  $('wcArea').addEventListener('input', () => {
    updateWordStats();
    clearTimeout(wcTimer);
    wcTimer = setTimeout(() => store.set({ wordCounterText: $('wcArea').value }), 400);
  });

  $('wcCopy').addEventListener('click', async () => {
    const text = $('wcArea').value;
    if (!text) return toast('Nothing to copy');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      $('wcArea').select();
      document.execCommand('copy');
    }
    toast('Text copied');
  });

  $('wcClear').addEventListener('click', async () => {
    if (!$('wcArea').value) return toast('Already empty');
    const ok = await confirmModal('Clear text?', 'This will remove all text from the word counter.', 'Clear');
    if (!ok) return;
    $('wcArea').value = '';
    updateWordStats();
    clearTimeout(wcTimer);
    store.set({ wordCounterText: '' });
    toast('Text cleared');
    $('wcArea').focus();
  });
}

/* ================= Tool 4: Password generator ================= */
// Only settings are persisted; generated passwords are never stored.
const PW_SETS = {
  upper:   'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower:   'abcdefghijklmnopqrstuvwxyz',
  digits:  '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~'
};
const PW_SIMILAR = /[Il1O0o]/g;
const PW_DEFAULTS = { length: 16, upper: true, lower: true, digits: true, symbols: true, similar: false };
const PW_OPTS = { upper: 'pwUpper', lower: 'pwLower', digits: 'pwDigits', symbols: 'pwSymbols' };
let pwSettings = { ...PW_DEFAULTS };

// Unbiased secure random integer in [0, max) via rejection sampling
function randInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}

function pwCharsets() {
  return Object.keys(PW_OPTS)
    .filter((k) => pwSettings[k])
    .map((k) => (pwSettings.similar ? PW_SETS[k].replace(PW_SIMILAR, '') : PW_SETS[k]));
}

function generatePassword() {
  const sets = pwCharsets();
  const pool = sets.join('');
  // Guarantee at least one character from every selected set
  const chars = sets.map((s) => s[randInt(s.length)]);
  while (chars.length < pwSettings.length) chars.push(pool[randInt(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function renderPassword(animate) {
  const pw = generatePassword();
  $('pwText').textContent = pw;

  const poolSize = pwCharsets().join('').length;
  const bits = Math.round(pwSettings.length * Math.log2(poolSize));
  const [level, label] =
    bits < 40 ? [1, 'Weak'] : bits < 60 ? [2, 'Medium'] : bits < 80 ? [3, 'Strong'] : [4, 'Ultra'];
  $('pwBars').dataset.level = level;
  $('pwStrength').textContent = label;
  $('pwBits').textContent = bits;

  if (animate) {
    const b = $('pwRegen');
    b.classList.remove('spin');
    void b.offsetWidth; // restart animation
    b.classList.add('spin');
  }
}

function syncLength() {
  const r = $('pwLen');
  $('pwLenVal').textContent = r.value;
  r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');
}

const savePwSettings = () => store.set({ passwordSettings: pwSettings });

async function initPassword() {
  const { passwordSettings } = await store.get(['passwordSettings']);
  if (passwordSettings && typeof passwordSettings === 'object') {
    pwSettings = { ...PW_DEFAULTS, ...passwordSettings };
  }
  pwSettings.length = Math.min(32, Math.max(8, parseInt(pwSettings.length, 10) || 16));
  if (!Object.keys(PW_OPTS).some((k) => pwSettings[k])) pwSettings.lower = true;

  $('pwRegen').innerHTML = ICONS.refresh;
  $('pwLen').value = pwSettings.length;
  syncLength();
  for (const [k, id] of Object.entries(PW_OPTS)) $(id).checked = !!pwSettings[k];
  $('pwSimilar').checked = !!pwSettings.similar;
  renderPassword(false);

  $('pwLen').addEventListener('input', () => {
    pwSettings.length = parseInt($('pwLen').value, 10);
    syncLength();
    renderPassword(false);
  });
  $('pwLen').addEventListener('change', savePwSettings);

  for (const [k, id] of Object.entries(PW_OPTS)) {
    $(id).addEventListener('change', (e) => {
      if (!e.target.checked && !Object.keys(PW_OPTS).some((o) => o !== k && pwSettings[o])) {
        e.target.checked = true;
        return toast('Keep at least one character type');
      }
      pwSettings[k] = e.target.checked;
      savePwSettings();
      renderPassword(true);
    });
  }
  $('pwSimilar').addEventListener('change', (e) => {
    pwSettings.similar = e.target.checked;
    savePwSettings();
    renderPassword(true);
  });

  $('pwRegen').addEventListener('click', () => renderPassword(true));
  $('pwNew').addEventListener('click', () => renderPassword(true));

  $('pwCopy').addEventListener('click', async () => {
    const pw = $('pwText').textContent;
    try {
      await navigator.clipboard.writeText(pw);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = pw;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    const btn = $('pwCopy');
    btn.textContent = 'Copied ✓';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => (btn.textContent = 'Copy'), 1500);
  });
}

/* ================= Tool 5: Focus timer ================= */
// background.js owns the timer; the popup sends actions and renders from storage.
const TIMER_MODES = {
  focus: { label: 'Focus', min: 25 },
  short: { label: 'Short break', min: 5 },
  long:  { label: 'Long break', min: 15 },
  test:  { label: 'Test', min: 1 }
};
const RING_C = 2 * Math.PI * 88;
let timerState = null;
let focusStats = null;
let timerTick = null;

const idleTimerState = (mode) => {
  const d = TIMER_MODES[mode].min * 60000;
  return { mode, duration: d, remaining: d, status: 'idle', endAt: null };
};
const timerRemaining = (t) => (t.status === 'running' ? Math.max(0, t.endAt - Date.now()) : t.remaining);
const todayKeyPopup = () => new Date().toLocaleDateString('en-CA');

function renderTimerTime() {
  const t = timerState;
  const ms = timerRemaining(t);
  const s = Math.ceil(ms / 1000);
  $('tmTime').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('tmRing').style.strokeDashoffset = RING_C * (1 - ms / t.duration);
}

function renderTimer() {
  const t = timerState;
  renderTimerTime();
  $('tmLabel').textContent =
    t.status === 'running' ? TIMER_MODES[t.mode].label + ' · running'
    : t.status === 'paused' ? 'Paused'
    : TIMER_MODES[t.mode].label;
  document.querySelectorAll('#tmModes .chip').forEach((c) => c.classList.toggle('active', c.dataset.mode === t.mode));
  $('tmStart').disabled = t.status === 'running';
  $('tmPause').disabled = t.status !== 'running';
  $('tmReset').disabled = t.status === 'idle';
  $('tmCount').textContent = focusStats && focusStats.date === todayKeyPopup() ? focusStats.count : 0;

  clearInterval(timerTick);
  if (t.status === 'running') timerTick = setInterval(renderTimerTime, 250);
}

function timerSend(action, mode) {
  if (!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage)) {
    return toast('Open from the extension to use the timer');
  }
  chrome.runtime.sendMessage({ type: 'timer', action, mode }).catch(() => toast('Timer unavailable, reload the extension'));
}

async function initTimer() {
  const data = await store.get(['timer', 'focusStats']);
  timerState = data.timer && TIMER_MODES[data.timer.mode] ? data.timer : idleTimerState('focus');
  focusStats = data.focusStats || null;
  $('tmRing').style.strokeDasharray = RING_C;
  renderTimer();

  $('tmStart').addEventListener('click', () => timerSend('start'));
  $('tmPause').addEventListener('click', () => timerSend('pause'));
  $('tmReset').addEventListener('click', () => timerSend('reset'));

  $('tmModes').addEventListener('click', async (e) => {
    const btn = e.target.closest('.chip');
    if (!btn || btn.dataset.mode === timerState.mode && timerState.status === 'idle') return;
    if (timerState.status !== 'idle') {
      const ok = await confirmModal('Switch timer?', 'The current timer will be reset.', 'Switch');
      if (!ok) return;
    }
    timerSend('mode', btn.dataset.mode);
  });

  if (hasChrome && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !(ch.timer || ch.focusStats)) return;
      if (ch.timer) timerState = ch.timer.newValue && TIMER_MODES[ch.timer.newValue.mode] ? ch.timer.newValue : idleTimerState('focus');
      if (ch.focusStats) focusStats = ch.focusStats.newValue || null;
      renderTimer();
    });
  }
}

/* ================= Tool 6: Color picker ================= */
// Storage: colorCurrent (HEX string), colorRecent (array of HEX, newest first, max 12)
// HSV is the working model while editing, so hue survives greys/black.
const CP_MAX = 12;
const CP_DEFAULT = '#4F1A7A';
let cpCurrent = CP_DEFAULT;
let cpHsv = { h: 0, s: 0, v: 0 };
let cpRecent = [];

function normHex(v) {
  v = String(v || '').trim();
  let m = v.match(/^#?([0-9a-f]{6})$/i);
  if (m) return '#' + m[1].toUpperCase();
  m = v.match(/^#?([0-9a-f]{3})$/i);
  if (m) return '#' + m[1].split('').map((c) => c + c).join('').toUpperCase();
  m = v.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) return '#' + [m[1], m[2], m[3]].map((n) => Math.min(255, +n).toString(16).padStart(2, '0')).join('').toUpperCase();
  return null;
}

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (r, g, b) =>
  '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

function hsvToRgb(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return [f(5), f(3), f(1)];
}

// h in degrees, s and l in 0..1
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return ('#' + f(0) + f(8) + f(4)).toUpperCase();
}

function colorFormats(hex) {
  const [r, g, b] = hexToRgb(hex);
  const rf = r / 255, gf = g / 255, bf = b / 255;
  const max = Math.max(rf, gf, bf), min = Math.min(rf, gf, bf), d = max - min;
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === rf ? ((gf - bf) / d) % 6 : max === gf ? (bf - rf) / d + 2 : (rf - gf) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return {
    hex,
    h: h % 360, s, l,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h % 360}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
  };
}

// Dark text on light colors, white text on dark colors
const isLight = (hex) => {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150;
};

function cpShades(f) {
  return {
    lighter: hslToHex(f.h, f.s, Math.min(0.97, f.l + 0.25)),
    base: f.hex,
    darker: hslToHex(f.h, f.s, Math.max(0.03, f.l - 0.25))
  };
}

function setFromHex(hex) {
  cpCurrent = hex;
  const hsv = rgbToHsv(...hexToRgb(hex));
  if (hsv.s === 0 || hsv.v === 0) hsv.h = cpHsv.h; // keep hue on greys/black
  cpHsv = hsv;
}

function applyHsv() {
  cpCurrent = rgbToHex(...hsvToRgb(cpHsv.h, cpHsv.s, cpHsv.v));
  renderColor();
}

const saveCurrentColor = () => store.set({ colorCurrent: cpCurrent });

function addRecent(hex) {
  cpRecent = [hex, ...cpRecent.filter((c) => c !== hex)].slice(0, CP_MAX);
  store.set({ colorCurrent: cpCurrent, colorRecent: cpRecent });
  renderRecent();
}

function renderColor() {
  const f = colorFormats(cpCurrent);
  const [r, g, b] = hexToRgb(cpCurrent);

  const banner = $('cpBanner');
  banner.style.backgroundColor = f.hex;
  banner.classList.toggle('on-light', isLight(f.hex));
  $('cpBannerHex').textContent = f.hex;
  if (!banner._copied) $('cpBannerRgb').textContent = f.rgb;

  const shades = cpShades(f);
  document.querySelectorAll('.cp-shade').forEach((p) => {
    const hex = shades[p.dataset.shade];
    p.style.backgroundColor = hex;
    p.classList.toggle('on-light', isLight(hex));
    p.querySelector('.cp-shade-hex').textContent = hex;
  });

  $('cpPreview').style.backgroundColor = f.hex;
  $('cpSv').style.backgroundColor = `hsl(${cpHsv.h}, 100%, 50%)`;
  const handle = $('cpSvHandle');
  handle.style.left = cpHsv.s * 100 + '%';
  handle.style.top = (1 - cpHsv.v) * 100 + '%';
  handle.style.backgroundColor = f.hex;
  $('cpSv').setAttribute('aria-valuetext', `Saturation ${Math.round(cpHsv.s * 100)}%, brightness ${Math.round(cpHsv.v * 100)}%`);

  const hue = $('cpHue');
  if (document.activeElement !== hue) hue.value = Math.round(cpHsv.h) % 360;
  hue.style.setProperty('--hue-color', `hsl(${cpHsv.h}, 100%, 50%)`);

  [['cpR', r], ['cpG', g], ['cpB', b]].forEach(([id, val]) => {
    if (document.activeElement !== $(id)) $(id).value = val;
  });

  $('cpHex').textContent = f.hex;
  $('cpRgb').textContent = f.rgb;
  $('cpHsl').textContent = f.hsl;

  document.querySelectorAll('.cp-dot').forEach((d) => d.classList.toggle('active', d.dataset.hex === cpCurrent));
}

function renderRecent() {
  const box = $('cpRecent');
  box.innerHTML = '';
  if (!cpRecent.length) {
    const e = document.createElement('div');
    e.className = 'empty';
    e.textContent = 'Picked and copied colors will appear here.';
    box.appendChild(e);
  }
  cpRecent.forEach((hex) => {
    const dot = document.createElement('button');
    dot.className = 'cp-dot' + (hex === cpCurrent ? ' active' : '');
    dot.dataset.hex = hex;
    dot.style.backgroundColor = hex;
    dot.title = hex;
    dot.setAttribute('aria-label', 'Load ' + hex);
    dot.addEventListener('click', () => {
      setFromHex(hex);
      saveCurrentColor();
      renderColor();
    });
    box.appendChild(dot);
  });
  $('cpClear').classList.toggle('hidden', !cpRecent.length);
}

function flashCopied(el, restore) {
  el.textContent = 'Copied ✓';
  el.classList.add('copied');
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.textContent = restore(); el.classList.remove('copied'); }, 1500);
}

function pickedColor(hex) {
  setFromHex(hex);
  renderColor();
  addRecent(hex); // saved first, in case the popup closes
}

function openNativePicker() {
  const input = $('cpInput');
  input.value = cpCurrent.toLowerCase();
  try { input.showPicker(); } catch { input.click(); }
}

async function pickColor() {
  if (!window.EyeDropper) return openNativePicker();
  try {
    const { sRGBHex } = await new EyeDropper().open();
    const hex = normHex(sRGBHex);
    if (hex) { pickedColor(hex); toast('Picked ' + hex); }
  } catch (e) {
    if (e && e.name === 'AbortError') return; // user pressed Esc
    openNativePicker();
  }
}

async function initColor() {
  const { colorCurrent, colorRecent } = await store.get(['colorCurrent', 'colorRecent']);
  cpRecent = Array.isArray(colorRecent) ? colorRecent.map(normHex).filter(Boolean).slice(0, CP_MAX) : [];
  setFromHex(normHex(colorCurrent) || CP_DEFAULT);
  $('cpPickIcon').innerHTML = ICONS.pipette;
  if (!window.EyeDropper) $('cpPickLabel').textContent = 'Choose a color';
  renderRecent();
  renderColor();

  // Hero banner: copy HEX
  $('cpBanner').addEventListener('click', async () => {
    const banner = $('cpBanner');
    await copyText(cpCurrent);
    addRecent(cpCurrent);
    banner._copied = true;
    $('cpBannerRgb').textContent = 'Copied ✓';
    clearTimeout(banner._t);
    banner._t = setTimeout(() => { banner._copied = false; $('cpBannerRgb').textContent = colorFormats(cpCurrent).rgb; }, 1500);
  });

  // Shade pills: copy their HEX
  document.querySelectorAll('.cp-shade').forEach((p) => {
    p.addEventListener('click', async () => {
      const hex = p.querySelector('.cp-shade-hex').textContent;
      await copyText(hex);
      addRecent(hex);
      const label = p.querySelector('.cp-shade-label');
      const name = label.dataset.name || (label.dataset.name = label.textContent);
      flashCopied(label, () => name);
    });
  });

  // Pick from page / native fallback
  $('cpPick').addEventListener('click', pickColor);
  $('cpInput').addEventListener('change', (e) => {
    const hex = normHex(e.target.value);
    if (hex) pickedColor(hex);
  });

  // Saturation / brightness area
  const sv = $('cpSv');
  const svFromEvent = (e) => {
    const r = sv.getBoundingClientRect();
    cpHsv.s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    cpHsv.v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    applyHsv();
  };
  sv.addEventListener('pointerdown', (e) => {
    sv.setPointerCapture(e.pointerId);
    sv.focus();
    svFromEvent(e);
    sv.onpointermove = svFromEvent;
  });
  const svEnd = () => { if (sv.onpointermove) { sv.onpointermove = null; saveCurrentColor(); } };
  sv.addEventListener('pointerup', svEnd);
  sv.addEventListener('pointercancel', svEnd);
  sv.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const moves = { ArrowLeft: ['s', -step], ArrowRight: ['s', step], ArrowUp: ['v', step], ArrowDown: ['v', -step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    cpHsv[m[0]] = Math.min(1, Math.max(0, cpHsv[m[0]] + m[1]));
    applyHsv();
    saveCurrentColor();
  });

  // Hue slider
  $('cpHue').addEventListener('input', (e) => { cpHsv.h = +e.target.value; applyHsv(); });
  $('cpHue').addEventListener('change', saveCurrentColor);

  // R / G / B inputs
  const rgbIds = ['cpR', 'cpG', 'cpB'];
  rgbIds.forEach((id) => {
    $(id).addEventListener('input', () => {
      const vals = rgbIds.map((i) => $(i).value.trim());
      if (vals.some((v) => v === '' || !/^\d+$/.test(v))) return;
      const [r, g, b] = vals.map((v) => Math.min(255, +v));
      setFromHex(rgbToHex(r, g, b));
      renderColor();
    });
    $(id).addEventListener('change', () => {
      $(id).value = hexToRgb(cpCurrent)[rgbIds.indexOf(id)]; // show the clamped value
      saveCurrentColor();
    });
  });

  // Copy rows
  document.querySelectorAll('.cp-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const f = colorFormats(cpCurrent);
      await copyText(f[btn.dataset.fmt]);
      addRecent(cpCurrent);
      flashCopied(btn, () => 'Copy');
    });
  });

  $('cpClear').addEventListener('click', async () => {
    const ok = await confirmModal('Clear recent colors?', `Remove all ${cpRecent.length} saved colors?`, 'Clear');
    if (!ok) return;
    cpRecent = [];
    store.set({ colorRecent: [] });
    renderRecent();
    toast('Recent colors cleared');
  });
}

/* ================= Tool 7: Daily quote ================= */
// Storage: lastQuoteIndex (number), favoriteQuotes (array of indexes)
// QUOTES lives in quotes.js (shared with the new tab page)
let dqIndex = 0;
let dqFavs = [];

const dqHour12 = (() => {
  try {
    const o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    return o.hour12 ?? /h1[12]/.test(o.hourCycle || '');
  } catch { return false; }
})();

function tickClock() {
  const d = new Date();
  let h = d.getHours();
  let ampm = '';
  if (dqHour12) { ampm = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
  const mm = String(d.getMinutes()).padStart(2, '0');
  $('dqTime').textContent = `${dqHour12 ? h : String(h).padStart(2, '0')}:${mm}`;
  $('dqSec').textContent = ':' + String(d.getSeconds()).padStart(2, '0');
  $('dqAmPm').textContent = ampm;
  $('dqWeekday').textContent = d.toLocaleDateString(undefined, { weekday: 'long' });
  $('dqDay').textContent = d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

function renderQuote(animate) {
  const q = QUOTES[dqIndex];
  $('dqCat').textContent = q.category;
  $('dqText').textContent = `“${q.text}”`;
  $('dqAuthor').textContent = '— ' + q.author;
  const fav = dqFavs.includes(dqIndex);
  $('dqFav').classList.toggle('active', fav);
  $('dqFav').textContent = fav ? 'Favorited ♥' : 'Favorite ♥';
  if (animate) {
    const c = $('dqCard');
    c.classList.remove('swap');
    void c.offsetWidth; // restart animation
    c.classList.add('swap');
  }
}

async function initQuote() {
  const { lastQuoteIndex, favoriteQuotes } = await store.get(['lastQuoteIndex', 'favoriteQuotes']);
  dqFavs = Array.isArray(favoriteQuotes) ? favoriteQuotes.filter((i) => Number.isInteger(i) && i >= 0 && i < QUOTES.length) : [];
  if (Number.isInteger(lastQuoteIndex) && lastQuoteIndex >= 0 && lastQuoteIndex < QUOTES.length) {
    dqIndex = lastQuoteIndex;
  } else {
    dqIndex = Math.floor(Date.now() / 86400000) % QUOTES.length; // quote of the day
    store.set({ lastQuoteIndex: dqIndex });
  }
  $('dqSearchIcon').innerHTML = ICONS.search;
  tickClock();
  setInterval(tickClock, 1000);
  renderQuote(false);

  $('dqSearch').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('dqQuery').value.trim();
    if (!q) return $('dqQuery').focus();
    const url = 'https://www.google.com/search?q=' + encodeURIComponent(q);
    if (hasChrome && chrome.tabs) chrome.tabs.create({ url });
    else window.open(url, '_blank', 'noopener');
    $('dqQuery').value = '';
  });

  // Never the same quote twice in a row: pick from the other 29
  $('dqNew').addEventListener('click', () => {
    dqIndex = (dqIndex + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length;
    store.set({ lastQuoteIndex: dqIndex });
    renderQuote(true);
  });

  $('dqCopy').addEventListener('click', async () => {
    const q = QUOTES[dqIndex];
    await copyText(`“${q.text}” — ${q.author}`);
    const b = $('dqCopy');
    b.textContent = 'Copied ✓';
    clearTimeout(b._t);
    b._t = setTimeout(() => (b.textContent = 'Copy'), 1500);
  });

  $('dqFav').addEventListener('click', () => {
    const fav = dqFavs.includes(dqIndex);
    dqFavs = fav ? dqFavs.filter((i) => i !== dqIndex) : [...dqFavs, dqIndex];
    store.set({ favoriteQuotes: dqFavs });
    renderQuote(false);
    toast(fav ? 'Removed from favorites' : 'Added to favorites ♥');
  });
}

/* ================= Tool 8: Emoji & symbols ================= */
// Library lives in emoji-data.js (EMOJI_DB: 3,600+ items with search words and tab bitmask).
// Storage: emojiRecent (array of strings, newest first, max 10, unique)
const EMOJI_TABS = EMOJI_DB.tabs;
const EMOJI_ITEMS = EMOJI_DB.items.map(([c, name, words, mask], i) => ({
  c, name, mask, i,
  words: [...new Set((words + ' ' + EMOJI_TABS.filter((t, b) => mask & (1 << b)).join(' ')).toLowerCase().split(/\s+/).filter(Boolean))]
}));
const EMOJI_BY_CHAR = new Map(EMOJI_ITEMS.map((it) => [it.c, it]));
const EMOJI_RECENT_MAX = 10;
const EMOJI_SEARCH_LIMIT = 400;
let emCat = 'Smileys';
let emRecent = [];

function emojiCell(c, title) {
  const b = document.createElement('button');
  b.className = 'em-cell';
  b.textContent = c;
  b.title = title ? `${title} (click to copy)` : 'Click to copy';
  b.setAttribute('aria-label', 'Copy ' + (title || c));
  b.addEventListener('click', () => copyEmoji(c, b));
  return b;
}

const emojiName = (c) => (EMOJI_BY_CHAR.get(c) || {}).name || '';

// Word-based search: every query word must match a whole word or the start of one.
function searchEmoji(q) {
  const words = q.toLowerCase().match(/[a-z0-9]+/g);
  if (!words) return EMOJI_ITEMS.filter((it) => it.c.includes(q.trim()));
  const hits = [];
  for (const it of EMOJI_ITEMS) {
    let score = 0;
    for (const w of words) {
      if (it.words.includes(w)) score += 2;
      else if (it.words.some((t) => t.startsWith(w))) score += 1;
      else { score = -1; break; }
    }
    if (score > 0) hits.push([score, it]);
  }
  hits.sort((a, b) => b[0] - a[0] || a[1].i - b[1].i);
  return hits.map((h) => h[1]);
}

function renderEmojiGrid() {
  const q = $('emSearch').value.trim();
  const bit = 1 << EMOJI_TABS.indexOf(emCat);
  let items = q ? searchEmoji(q) : EMOJI_ITEMS.filter((it) => it.mask & bit);
  const total = items.length;
  if (q && total > EMOJI_SEARCH_LIMIT) items = items.slice(0, EMOJI_SEARCH_LIMIT);

  $('emTabs').classList.toggle('searching', !!q);
  document.querySelectorAll('#emTabs .chip').forEach((t) => t.classList.toggle('active', t.dataset.cat === emCat));

  const grid = $('emGrid');
  grid.innerHTML = '';
  if (!items.length) {
    const e = document.createElement('div');
    e.className = 'empty';
    e.textContent = 'No matches. Try another word.';
    grid.appendChild(e);
    return;
  }
  const frag = document.createDocumentFragment();
  items.forEach((it) => frag.appendChild(emojiCell(it.c, it.name)));
  if (q && total > items.length) {
    const more = document.createElement('div');
    more.className = 'em-more';
    more.textContent = `Showing ${items.length} of ${total} matches. Type more to narrow it down.`;
    frag.appendChild(more);
  }
  grid.appendChild(frag);
  grid.scrollTop = 0;
}

function renderEmojiRecent() {
  const row = $('emRecent');
  row.innerHTML = '';
  if (!emRecent.length) {
    const e = document.createElement('span');
    e.className = 'em-recent-empty';
    e.textContent = 'Copied items show up here';
    row.appendChild(e);
    return;
  }
  emRecent.forEach((c) => row.appendChild(emojiCell(c, emojiName(c))));
}

async function copyEmoji(c, cell) {
  await copyText(c);
  emRecent = [c, ...emRecent.filter((x) => x !== c)].slice(0, EMOJI_RECENT_MAX);
  store.set({ emojiRecent: emRecent });
  toast(`Copied! ✓  ${c}`);
  cell.classList.add('copied');
  setTimeout(() => cell.classList.remove('copied'), 600);
  renderEmojiRecent();
}

async function initEmoji() {
  const { emojiRecent } = await store.get(['emojiRecent']);
  emRecent = Array.isArray(emojiRecent)
    ? [...new Set(emojiRecent.filter((x) => typeof x === 'string' && x))].slice(0, EMOJI_RECENT_MAX)
    : [];

  const tabs = $('emTabs');
  EMOJI_TABS.forEach((cat) => {
    const t = document.createElement('button');
    t.className = 'chip';
    t.dataset.cat = cat;
    t.textContent = cat;
    tabs.appendChild(t);
  });
  tabs.addEventListener('click', (e) => {
    const t = e.target.closest('.chip');
    if (!t) return;
    emCat = t.dataset.cat;
    $('emSearch').value = '';
    renderEmojiGrid();
  });

  let searchTimer;
  $('emSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderEmojiGrid, 60);
  });
  $('emSearch').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('emSearch').value) { e.preventDefault(); $('emSearch').value = ''; renderEmojiGrid(); }
  });

  renderEmojiRecent();
  renderEmojiGrid();
}

/* ================= Tool 9: Dark mode ================= */
// Storage: darkSites (array of hostnames). content.js darkens matching sites on load and live.
const DM_BLOCKED_HOSTS = ['chrome.google.com', 'chromewebstore.google.com'];
let dmSites = [];
let dmHost = null;
let dmTabId = null;
let dmLabel = 'Browser page';

async function readActiveTab() {
  if (!(hasChrome && chrome.tabs)) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;
    dmTabId = tab.id;
    if (!tab.url) return;
    const u = new URL(tab.url);
    if ((u.protocol === 'http:' || u.protocol === 'https:') && !DM_BLOCKED_HOSTS.includes(u.hostname)) {
      dmHost = u.hostname;
      dmLabel = u.hostname;
    } else if (u.protocol === 'chrome-extension:') {
      dmLabel = 'Beast Toolbox page';
    } else if (u.protocol === 'http:' || u.protocol === 'https:') {
      dmLabel = u.hostname;
    } else {
      dmLabel = `${u.protocol}//${u.host}`.replace(/\/\/$/, '');
    }
  } catch { /* keep defaults */ }
}

function renderDark() {
  const on = !!dmHost && dmSites.includes(dmHost);
  $('dmHost').textContent = dmLabel;
  $('dmFavicon').textContent = (dmHost || '•').replace(/^www\./, '').charAt(0).toUpperCase();
  $('dmToggle').checked = on;
  $('dmToggle').disabled = !dmHost;
  $('dmState').textContent = on ? 'ON' : 'OFF';
  $('dmStatus').textContent = !dmHost
    ? 'Dark mode can\'t run on browser pages'
    : on ? 'Dark mode is on for this site' : 'Turn on to darken this site';
  $('dmCard').classList.toggle('on', on);
  $('dmCard').classList.toggle('disabled', !dmHost);

  $('dmCount').textContent = dmSites.length;
  const list = $('dmList');
  list.innerHTML = '';
  if (!dmSites.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No dark sites yet. Turn it on for a site above.';
    list.appendChild(li);
    return;
  }
  dmSites.forEach((host) => {
    const li = document.createElement('li');
    li.className = 'dm-item' + (host === dmHost ? ' current' : '');
    const name = document.createElement('span');
    name.className = 'dm-item-host';
    name.textContent = host;
    const rm = document.createElement('button');
    rm.className = 'dm-remove';
    rm.textContent = 'Remove';
    rm.title = `Stop using dark mode on ${host}`;
    rm.addEventListener('click', async () => {
      dmSites = dmSites.filter((h) => h !== host);
      await store.set({ darkSites: dmSites });
      renderDark();
      toast(`Removed ${host}`);
    });
    li.append(name, rm);
    list.appendChild(li);
  });
}

async function initDark() {
  const { darkSites } = await store.get(['darkSites']);
  dmSites = Array.isArray(darkSites) ? darkSites.filter((h) => typeof h === 'string' && h) : [];
  await readActiveTab();
  renderDark();

  $('dmToggle').addEventListener('change', async (e) => {
    if (!dmHost) return;
    const on = e.target.checked;
    dmSites = on ? [dmHost, ...dmSites.filter((h) => h !== dmHost)] : dmSites.filter((h) => h !== dmHost);
    await store.set({ darkSites: dmSites });
    // Tabs opened before the extension loaded have no content script yet
    if (on && dmTabId != null && chrome.scripting) {
      try { await chrome.scripting.executeScript({ target: { tabId: dmTabId }, files: ['content.js'] }); } catch { /* page blocks scripts */ }
    }
    renderDark();
    toast(on ? `Dark mode on for ${dmHost}` : `Dark mode off for ${dmHost}`);
  });
}

/* ================= Tool 10: Water reminder ================= */
// background.js owns the alarm. Storage: water { enabled, interval, nextAt }, waterLog { date, count }
const WR_INTERVALS = [15, 30, 45, 60, 1];
const WR_GOAL = 8;
const WR_RING_C = 2 * Math.PI * 88;
const WR_GLASS = svg('<path d="M5 3h14l-1.6 17.1a1 1 0 0 1-1 .9H7.6a1 1 0 0 1-1-.9z"/><path class="wr-water" d="M6.2 10h11.6l-1.05 10.2H7.25z"/>');
let wrState = { enabled: false, interval: 30, nextAt: null };
let wrLog = { date: '', count: 0 };
let wrTick = null;

const wrToday = () => new Date().toLocaleDateString('en-CA');
const wrCount = () => (wrLog.date === wrToday() ? wrLog.count : 0);

function wrNormalize(w) {
  w = w && typeof w === 'object' ? w : {};
  return {
    enabled: !!w.enabled,
    interval: WR_INTERVALS.includes(w.interval) ? w.interval : 30,
    nextAt: Number.isFinite(w.nextAt) ? w.nextAt : null
  };
}

function renderWaterTime() {
  const total = wrState.interval * 60000;
  const live = wrState.enabled && wrState.nextAt;
  const ms = live ? Math.min(total, Math.max(0, wrState.nextAt - Date.now())) : total;
  const s = Math.ceil(ms / 1000);
  $('wrTime').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('wrRing').style.strokeDashoffset = WR_RING_C * (1 - ms / total);
}

function renderWater() {
  const on = wrState.enabled;
  $('wrToggle').checked = on;
  $('wrState').textContent = on ? 'ON' : 'OFF';
  $('wrCard').classList.toggle('on', on);
  $('wrStatus').textContent = on
    ? `Every ${wrState.interval === 1 ? '1 minute (test)' : wrState.interval + ' minutes'}`
    : 'No reminders will fire';
  $('wrDial').classList.toggle('wr-off', !on);
  $('wrLabel').textContent = on ? 'until next break' : 'reminders off';
  document.querySelectorAll('#wrPills .chip').forEach((c) => c.classList.toggle('active', +c.dataset.min === wrState.interval));

  const n = wrCount();
  document.querySelectorAll('#wrGlasses .wr-glass').forEach((g, i) => g.classList.toggle('full', i < n));
  $('wrCount').textContent = `${n} / ${WR_GOAL} glasses`;
  $('wrGoal').classList.toggle('hidden', n < WR_GOAL);

  renderWaterTime();
  clearInterval(wrTick);
  if (on) wrTick = setInterval(renderWaterTime, 250);
}

function wrSend(enabled, interval) {
  if (!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage)) {
    return toast('Open from the extension to use reminders');
  }
  chrome.runtime.sendMessage({ type: 'water', enabled, interval }).catch(() => toast('Reminder unavailable, reload the extension'));
}

function setGlasses(count) {
  wrLog = { date: wrToday(), count: Math.max(0, count) };
  store.set({ waterLog: wrLog });
  renderWater();
}

async function initWater() {
  const data = await store.get(['water', 'waterLog']);
  wrState = wrNormalize(data.water);
  if (data.waterLog && typeof data.waterLog === 'object') wrLog = { date: String(data.waterLog.date || ''), count: +data.waterLog.count || 0 };
  $('wrRing').style.strokeDasharray = WR_RING_C;
  $('wrIcon').innerHTML = ICONS.water;

  const glasses = $('wrGlasses');
  for (let i = 0; i < WR_GOAL; i++) {
    const g = document.createElement('button');
    g.className = 'wr-glass';
    g.innerHTML = WR_GLASS;
    g.title = `Set to ${i + 1} glass${i ? 'es' : ''}`;
    g.setAttribute('aria-label', `Glass ${i + 1}`);
    g.addEventListener('click', () => {
      const n = wrCount();
      setGlasses(i + 1 === n ? i : i + 1); // clicking the last full glass empties it
    });
    glasses.appendChild(g);
  }
  renderWater();

  $('wrToggle').addEventListener('change', (e) => {
    wrSend(e.target.checked, wrState.interval);
    toast(e.target.checked ? 'Water reminders on 💧' : 'Water reminders off');
  });

  $('wrPills').addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c || +c.dataset.min === wrState.interval) return;
    wrSend(wrState.enabled, +c.dataset.min);
  });

  $('wrLog').addEventListener('click', () => {
    const n = wrCount() + 1;
    setGlasses(n);
    toast(n === WR_GOAL ? 'Daily goal reached! 🎉' : `Glass ${n} logged 💧`);
  });

  if (hasChrome && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== 'local' || !(ch.water || ch.waterLog)) return;
      if (ch.water) wrState = wrNormalize(ch.water.newValue);
      if (ch.waterLog && ch.waterLog.newValue) wrLog = ch.waterLog.newValue;
      renderWater();
    });
  }
}

/* ================= Boot ================= */
renderGrid();
initFloatToggle();
initNotes();
initTodos();
initWords();
initPassword();
initTimer();
initColor();
initQuote();
initEmoji();
initDark();
initWater();

/* ================= Embedded mode (in-page panel opened from the floating button) ================= */
(() => {
  const params = new URLSearchParams(location.search);
  if (params.get('embed') !== '1') return;
  document.documentElement.classList.add('embed');
  const tool = TOOLS.find((t) => t.id === params.get('tool'));
  if (tool && tool.view) showView(tool.view, tool);
})();
