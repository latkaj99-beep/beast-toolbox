'use strict';

/* ================= Dev auto-reload =================
   Only runs for unpacked ("Load unpacked") installs. Every second it re-reads
   the extension's files; when any of them change, it reloads the extension.
   Store installs never run this code. */
const DEV_FILES = ['manifest.json', 'background.js', 'popup.html', 'popup.css', 'popup.js', 'offscreen.html', 'offscreen.js', 'quotes.js', 'newtab.html', 'newtab.css', 'newtab.js', 'emoji-data.js', 'content.css'];
const DEV_ALARM = 'dev-auto-reload';
let devStarted = false;
let lastSig = null;
let pendingSig = null;

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

function watchedFiles() {
  const files = new Set(DEV_FILES);
  const m = chrome.runtime.getManifest();
  (m.content_scripts || []).forEach((cs) =>
    [...(cs.js || []), ...(cs.css || [])].forEach((f) => files.add(f))
  );
  return [...files];
}

async function filesSignature() {
  const parts = await Promise.all(
    watchedFiles().map((f) =>
      fetch(chrome.runtime.getURL(f), { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : ''))
        .catch(() => '')
    )
  );
  return parts.map((p) => p.length + ':' + hash(p)).join('|');
}

async function devCheck() {
  const sig = await filesSignature();
  if (lastSig === null) { lastSig = sig; return; }
  if (sig === lastSig) { pendingSig = null; return; }
  // Wait until files stop changing for one tick, then reload
  if (sig === pendingSig) chrome.runtime.reload();
  else pendingSig = sig;
}

function startDevReload() {
  if (devStarted) return;
  devStarted = true;
  setInterval(devCheck, 1000);
  // Keep the service worker awake while developing
  setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
  chrome.alarms.create(DEV_ALARM, { periodInMinutes: 0.5 });
  devCheck();
}

chrome.management.getSelf((self) => {
  if (self && self.installType === 'development') startDevReload();
});

// Wakes the worker if Chrome stopped it; getSelf above restarts the watcher
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === DEV_ALARM) startDevReload();
});

/* ================= Tool 5: Focus timer =================
   The worker owns the timer. State lives in storage key `timer`:
   { mode, duration, remaining, status: 'idle'|'running'|'paused', endAt }
   Completed focus sessions per day live in `focusStats`: { date, count }. */
const TIMER_MINUTES = { focus: 25, short: 5, long: 15, test: 1 };
const TIMER_END = 'focus-timer-end';
const TIMER_BADGE = 'focus-timer-badge';
const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

function idleTimer(mode) {
  const d = TIMER_MINUTES[mode] * 60000;
  return { mode, duration: d, remaining: d, status: 'idle', endAt: null };
}

async function getTimer() {
  const { timer } = await chrome.storage.local.get('timer');
  return timer && TIMER_MINUTES[timer.mode] ? timer : idleTimer('focus');
}

async function updateBadge(t) {
  if (t.status === 'idle') return chrome.action.setBadgeText({ text: '' });
  const ms = t.status === 'running' ? t.endAt - Date.now() : t.remaining;
  await chrome.action.setBadgeBackgroundColor({ color: t.status === 'running' ? '#681D52' : '#8E6C9E' });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  await chrome.action.setBadgeText({ text: Math.max(1, Math.ceil(ms / 60000)) + 'm' });
}

// Fire the badge alarm exactly when the displayed minute changes
function scheduleBadge(t) {
  const m = Math.ceil((t.endAt - Date.now()) / 60000);
  if (m <= 1) return chrome.alarms.clear(TIMER_BADGE);
  chrome.alarms.create(TIMER_BADGE, { when: t.endAt - (m - 1) * 60000 + 50 });
}

async function setTimer(t) {
  await chrome.storage.local.set({ timer: t });
  if (t.status === 'running') {
    chrome.alarms.create(TIMER_END, { when: t.endAt });
    scheduleBadge(t);
  } else {
    await chrome.alarms.clear(TIMER_END);
    await chrome.alarms.clear(TIMER_BADGE);
  }
  await updateBadge(t);
}

async function playChime() {
  try {
    const open = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
    if (open.length) await chrome.offscreen.closeDocument();
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play a short chime when the focus timer ends'
    });
    setTimeout(() => chrome.offscreen.closeDocument().catch(() => {}), 3000);
  } catch { /* sound is optional */ }
}

async function finishTimer() {
  const t = await getTimer();
  if (t.status !== 'running') return;
  if (t.mode === 'focus') {
    const { focusStats } = await chrome.storage.local.get('focusStats');
    const date = todayKey();
    const count = focusStats && focusStats.date === date ? focusStats.count + 1 : 1;
    await chrome.storage.local.set({ focusStats: { date, count } });
  }
  await setTimer(idleTimer(t.mode));

  const text = {
    focus: ['Focus session complete', 'Great work! Time for a break.'],
    short: ['Short break is over', 'Ready to focus again?'],
    long:  ['Long break is over', 'Ready to focus again?'],
    test:  ['Test timer done', 'Your 1-minute test timer finished.']
  }[t.mode];
  chrome.notifications.create('focus-timer-' + Date.now(), {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon128.png'),
    title: text[0],
    message: text[1],
    priority: 2
  });
  playChime();
}

async function runTimerAction(action, mode) {
  const t = await getTimer();
  if (action === 'start' && t.status !== 'running') {
    await setTimer({ ...t, status: 'running', endAt: Date.now() + t.remaining });
  } else if (action === 'pause' && t.status === 'running') {
    await setTimer({ ...t, status: 'paused', remaining: Math.max(0, t.endAt - Date.now()), endAt: null });
  } else if (action === 'reset') {
    await setTimer(idleTimer(t.mode));
  } else if (action === 'mode' && TIMER_MINUTES[mode]) {
    await setTimer(idleTimer(mode));
  } else if (action === 'finish') {
    await finishTimer();
  }
}

// Run actions one at a time so popup clicks and alarms never race
let timerQueue = Promise.resolve();
function timerAction(action, mode) {
  timerQueue = timerQueue.then(() => runTimerAction(action, mode)).catch(() => {});
  return timerQueue;
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'timer') timerAction(msg.action, msg.mode);
});

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === TIMER_END) timerAction('finish');
  if (a.name === TIMER_BADGE) {
    const t = await getTimer();
    if (t.status === 'running') { await updateBadge(t); scheduleBadge(t); }
  }
});

// On every worker start (browser restart, extension reload): restore alarms or finish a missed timer
(async () => {
  const t = await getTimer();
  if (t.status === 'running') {
    if (t.endAt <= Date.now()) return timerAction('finish');
    if (!(await chrome.alarms.get(TIMER_END))) chrome.alarms.create(TIMER_END, { when: t.endAt });
    scheduleBadge(t);
  }
  updateBadge(t);
})();

/* ================= Tool 10: Water reminder =================
   Storage `water`: { enabled, interval (minutes), nextAt }. One-shot alarm, rescheduled after
   each reminder. Turning it OFF clears the alarm, so nothing fires until it is ON again. */
const WATER_ALARM = 'water-reminder';
const WATER_INTERVALS = [15, 30, 45, 60, 1];

async function getWater() {
  const { water } = await chrome.storage.local.get('water');
  const w = water && typeof water === 'object' ? water : {};
  return {
    enabled: !!w.enabled,
    interval: WATER_INTERVALS.includes(w.interval) ? w.interval : 30,
    nextAt: Number.isFinite(w.nextAt) ? w.nextAt : null
  };
}

async function scheduleWater(w) {
  if (w.enabled) {
    w.nextAt = Date.now() + w.interval * 60000;
    chrome.alarms.create(WATER_ALARM, { when: w.nextAt });
  } else {
    w.nextAt = null;
    await chrome.alarms.clear(WATER_ALARM);
  }
  await chrome.storage.local.set({ water: w });
}

async function waterFired() {
  const w = await getWater();
  if (!w.enabled) return chrome.alarms.clear(WATER_ALARM);
  chrome.notifications.create('water-' + Date.now(), {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon128.png'),
    title: 'Time for Water & a Quick Stretch',
    message: 'Drink a glass of water and stretch for a minute. 💧',
    priority: 2
  });
  playChime();
  await scheduleWater(w);
}

let waterQueue = Promise.resolve();
const waterTask = (fn) => (waterQueue = waterQueue.then(fn).catch(() => {}));

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'water') return;
  waterTask(async () => {
    const w = await getWater();
    if (typeof msg.enabled === 'boolean') w.enabled = msg.enabled;
    if (WATER_INTERVALS.includes(msg.interval)) w.interval = msg.interval;
    await scheduleWater(w);
  });
});

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === WATER_ALARM) waterTask(waterFired);
});

// On every worker start: keep the alarm in step with the saved state
waterTask(async () => {
  const w = await getWater();
  if (!w.enabled) return chrome.alarms.clear(WATER_ALARM);
  if (await chrome.alarms.get(WATER_ALARM)) return;
  if (w.nextAt && w.nextAt > Date.now()) return chrome.alarms.create(WATER_ALARM, { when: w.nextAt });
  if (!w.nextAt) return scheduleWater(w);
  // Overdue: if the alarm is firing right now onAlarm handles it; otherwise start a fresh countdown
  setTimeout(() => waterTask(async () => {
    const w2 = await getWater();
    if (w2.enabled && (!w2.nextAt || w2.nextAt <= Date.now()) && !(await chrome.alarms.get(WATER_ALARM))) await scheduleWater(w2);
  }), 3000);
});
