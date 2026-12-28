'use strict';

/* Beast Toolbox new tab: clock, Google search and the Daily quote card.
   Shares lastQuoteIndex and favoriteQuotes with the popup (QUOTES comes from quotes.js). */
const $ = (id) => document.getElementById(id);
const hasStore = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
const store = {
  get: (keys) => (hasStore ? chrome.storage.local.get(keys) : Promise.resolve({})),
  set: (obj) => (hasStore ? chrome.storage.local.set(obj) : Promise.resolve())
};

/* ---------- Theme ---------- */
const svg = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICON_SUN = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const ICON_MOON = svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('themeIcon').innerHTML = t === 'dark' ? ICON_SUN : ICON_MOON;
  $('themeLabel').textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
  try { localStorage.setItem('ntTheme', t); } catch { /* ignore */ }
}

// localStorage gives an instant theme (no flash); chrome.storage keeps it in sync
let theme = 'dark';
try { theme = localStorage.getItem('ntTheme') || 'dark'; } catch { /* ignore */ }
applyTheme(theme);
store.get(['newtabTheme']).then(({ newtabTheme }) => {
  if ((newtabTheme === 'dark' || newtabTheme === 'light') && newtabTheme !== theme) {
    theme = newtabTheme;
    applyTheme(theme);
  }
});
$('themeBtn').addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  applyTheme(theme);
  store.set({ newtabTheme: theme });
});

/* ---------- Toast & copy ---------- */
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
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

/* ---------- Clock ---------- */
const hour12 = (() => {
  try {
    const o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    return o.hour12 ?? /h1[12]/.test(o.hourCycle || '');
  } catch { return false; }
})();

function tick() {
  const d = new Date();
  let h = d.getHours();
  let ampm = '';
  if (hour12) { ampm = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
  $('time').textContent = `${hour12 ? h : String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  $('sec').textContent = ':' + String(d.getSeconds()).padStart(2, '0');
  $('ampm').textContent = ampm;
  $('date').textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
tick();
setInterval(tick, 1000);

/* ---------- Search ---------- */
$('search').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('query').value.trim();
  if (!q) return $('query').focus();
  window.location.href = 'https://www.google.com/search?q=' + encodeURIComponent(q);
});

/* ---------- Quote ---------- */
let index = 0;
let favs = [];

function renderQuote(animate) {
  const q = QUOTES[index];
  $('cat').textContent = q.category;
  $('text').textContent = `“${q.text}”`;
  $('author').textContent = '— ' + q.author;
  const fav = favs.includes(index);
  $('favBtn').classList.toggle('active', fav);
  $('favBtn').textContent = fav ? 'Favorited ♥' : 'Favorite ♥';
  if (animate) {
    const c = $('card');
    c.classList.remove('swap');
    void c.offsetWidth; // restart animation
    c.classList.add('swap');
  }
}

store.get(['lastQuoteIndex', 'favoriteQuotes']).then(({ lastQuoteIndex, favoriteQuotes }) => {
  favs = Array.isArray(favoriteQuotes) ? favoriteQuotes.filter((i) => Number.isInteger(i) && i >= 0 && i < QUOTES.length) : [];
  if (Number.isInteger(lastQuoteIndex) && lastQuoteIndex >= 0 && lastQuoteIndex < QUOTES.length) {
    index = lastQuoteIndex;
  } else {
    index = Math.floor(Date.now() / 86400000) % QUOTES.length;
    store.set({ lastQuoteIndex: index });
  }
  renderQuote(true);
});

// Never the same quote twice in a row: pick from the other 29
$('newBtn').addEventListener('click', () => {
  index = (index + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length;
  store.set({ lastQuoteIndex: index });
  renderQuote(true);
});

$('copyBtn').addEventListener('click', async () => {
  const q = QUOTES[index];
  await copyText(`“${q.text}” — ${q.author}`);
  const b = $('copyBtn');
  b.textContent = 'Copied ✓';
  clearTimeout(b._t);
  b._t = setTimeout(() => (b.textContent = 'Copy'), 1500);
});

$('favBtn').addEventListener('click', () => {
  const fav = favs.includes(index);
  favs = fav ? favs.filter((i) => i !== index) : [...favs, index];
  store.set({ favoriteQuotes: favs });
  renderQuote(false);
  toast(fav ? 'Removed from favorites' : 'Added to favorites ♥');
});
