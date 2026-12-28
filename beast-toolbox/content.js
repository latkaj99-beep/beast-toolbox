'use strict';

/* ================= Dark mode (Tool 9) =================
   Darkens sites saved in storage key `darkSites` by inverting the page, then
   counter-inverting media so photos and videos keep their real colors. */
(() => {
  if (window.__beastDarkInit) return; // already running in this page
  window.__beastDarkInit = true;

  const host = location.hostname;
  if (!host) return;

  const STYLE_ID = 'beast-toolbox-dark-mode';
  const CSS = `
    html { filter: invert(1) hue-rotate(180deg) !important; background-color: #fff; }
    img, video, picture, canvas, embed, object { filter: invert(1) hue-rotate(180deg) !important; }
    picture img, picture video { filter: none !important; }
    #beast-toolbox-root { filter: invert(1) hue-rotate(180deg) !important; }
  `;

  function apply(on) {
    const root = document.documentElement;
    if (!root) return;
    let style = document.getElementById(STYLE_ID);
    if (on && !style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      (document.head || root).appendChild(style);
    } else if (!on && style) {
      style.remove();
    }
  }

  const isDark = (sites) => Array.isArray(sites) && sites.includes(host);

  chrome.storage.local.get('darkSites').then(({ darkSites }) => apply(isDark(darkSites)));

  // React instantly when the popup turns the site on/off or removes it
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.darkSites) apply(isDark(changes.darkSites.newValue));
  });
})();

/* ================= Floating button + radial tool menu =================
   Shadow DOM orb (#beast-toolbox-root). Drag to move (saved as `floatPos`), double-click to open
   9 tools in a circle, click a tool to open it in an in-page panel (popup.html in embed mode, so it
   shares the same storage). Shown only while `floatingButton` is not false. */
(() => {
  if (window.__beastFloatInit) return;
  window.__beastFloatInit = true;
  if (window.top !== window) return;

  const ORB = 48;        // orb size
  const R = 88;          // radial menu radius
  const ITEM = 42;       // radial item size
  const PAD = 8;         // viewport margin
  const PANEL_W = 340;
  const PANEL_H = 524;

  const svg = (inner) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const EMBLEM = '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">' +
    '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.8"/>' +
    '<rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8"/>' +
    '<rect x="13" y="13" width="7.5" height="7.5" rx="1.8"/>' +
    '<path d="M16.75 3.2l1.05 3.5 3.5 1.05-3.5 1.05-1.05 3.5-1.05-3.5-3.5-1.05 3.5-1.05z"/></svg>';

  const TOOLS = [
    { id: 'notes',    name: 'Quick notes',        icon: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>') },
    { id: 'todo',     name: 'To-do list',         icon: svg('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>') },
    { id: 'words',    name: 'Word counter',       icon: svg('<path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>') },
    { id: 'password', name: 'Password generator', icon: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.2"/>') },
    { id: 'timer',    name: 'Focus timer',        icon: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>') },
    { id: 'color',    name: 'Color picker',       icon: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>') },
    { id: 'emoji',    name: 'Emoji & symbols',    icon: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>') },
    { id: 'dark',     name: 'Dark mode',          icon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>') },
    { id: 'water',    name: 'Water reminder',     icon: svg('<path d="M12 2.7s-6 6.6-6 11.3a6 6 0 0 0 12 0c0-4.7-6-11.3-6-11.3z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>') }
  ];

  let host = null, orb, menu, ring, items = [], panel, panelBody, titleEl, headIcon, frame = null;
  let pos = null;            // orb top-left {x, y}
  let menuOpen = false;
  let panelOpen = false;
  let currentTool = null;
  let drag = null;
  let justDragged = false;

  const alive = () => { try { return !!chrome.runtime.id; } catch { return false; } };
  const vw = () => Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
  const vh = () => window.innerHeight;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const clampPos = (p) => ({ x: clamp(p.x, PAD, vw() - ORB - PAD), y: clamp(p.y, PAD, vh() - ORB - PAD) });
  const validPos = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function save(obj) {
    if (!alive()) return teardown();
    try { chrome.storage.local.set(obj); } catch { teardown(); }
  }

  /* ---------- Build ---------- */
  function build() {
    document.getElementById('beast-toolbox-root')?.remove(); // leftover from a reloaded extension
    host = document.createElement('div');
    host.id = 'beast-toolbox-root';
    host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'closed' });

    // Styles from content.css, applied inside the shadow root only
    fetch(chrome.runtime.getURL('content.css'))
      .then((r) => r.text())
      .then((css) => {
        try {
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(css);
          root.adoptedStyleSheets = [sheet];
        } catch {
          const st = document.createElement('style');
          st.textContent = css;
          root.prepend(st);
        }
      })
      .catch(() => {});

    ring = document.createElement('div');
    ring.className = 'bt-ring';

    menu = document.createElement('div');
    menu.className = 'bt-menu';
    items = TOOLS.map((tool, i) => {
      const b = document.createElement('button');
      b.className = 'bt-item';
      b.type = 'button';
      b.dataset.label = tool.name;
      b.setAttribute('aria-label', tool.name);
      b.style.setProperty('--i', i);
      b.innerHTML = tool.icon;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenu();
        openPanel(tool);
      });
      menu.appendChild(b);
      return b;
    });

    panel = document.createElement('div');
    panel.className = 'bt-panel';
    panel.setAttribute('role', 'dialog');
    const head = document.createElement('div');
    head.className = 'bt-head';
    headIcon = document.createElement('span');
    headIcon.className = 'bt-head-icon';
    titleEl = document.createElement('span');
    titleEl.className = 'bt-title';
    const close = document.createElement('button');
    close.className = 'bt-close';
    close.type = 'button';
    close.textContent = '×';
    close.title = 'Close';
    close.setAttribute('aria-label', 'Close panel');
    close.addEventListener('click', closePanel);
    head.append(headIcon, titleEl, close);
    panelBody = document.createElement('div');
    panelBody.className = 'bt-body';
    panel.append(head, panelBody);

    orb = document.createElement('div');
    orb.className = 'bt-orb';
    orb.tabIndex = 0;
    orb.setAttribute('role', 'button');
    orb.setAttribute('aria-label', 'Beast Toolbox: double-click for tools, drag to move');
    orb.title = 'Beast Toolbox · double-click for tools, drag to move';
    orb.innerHTML = EMBLEM;

    root.append(ring, menu, panel, orb);
    bindOrb();
    (document.body || document.documentElement).appendChild(host);
    placeOrb();
  }

  function teardown() {
    host?.remove();
    host = null;
  }

  /* ---------- Orb position & dragging ---------- */
  function placeOrb() {
    pos = clampPos(pos || { x: vw() - ORB - 24, y: vh() - ORB - 24 });
    orb.style.left = pos.x + 'px';
    orb.style.top = pos.y + 'px';
  }

  function bindOrb() {
    orb.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      drag = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, id: e.pointerId, moved: false };
    });
    orb.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        orb.setPointerCapture(e.pointerId);
        orb.classList.add('dragging');
        if (menuOpen) closeMenu();
      }
      pos = clampPos({ x: drag.ox + dx, y: drag.oy + dy });
      orb.style.left = pos.x + 'px';
      orb.style.top = pos.y + 'px';
      if (panelOpen) placePanel();
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        orb.classList.remove('dragging');
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 350);
        save({ floatPos: pos });
      }
      drag = null;
    };
    orb.addEventListener('pointerup', end);
    orb.addEventListener('pointercancel', end);

    orb.addEventListener('dblclick', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (justDragged) return;
      menuOpen ? closeMenu() : openMenu();
    });
    orb.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        menuOpen ? closeMenu() : openMenu();
      }
    });
  }

  /* ---------- Radial menu ---------- */
  function openMenu() {
    const ox = pos.x + ORB / 2, oy = pos.y + ORB / 2;
    const side = R + ITEM / 2 + 10;
    const top = R + ITEM / 2 + 40;   // room for the tooltip above the top item
    const bottom = R + ITEM / 2 + 10;
    // Edge detection: shift the circle inward when the orb is near a screen edge
    const cx = vw() < side * 2 ? vw() / 2 : clamp(ox, side, vw() - side);
    const cy = vh() < top + bottom ? vh() / 2 : clamp(oy, top, vh() - bottom);

    items.forEach((b, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / items.length;
      const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      b.style.left = x + 'px';
      b.style.top = y + 'px';
      b.style.setProperty('--dx', ox - x + 'px');
      b.style.setProperty('--dy', oy - y + 'px');
    });
    ring.style.left = cx + 'px';
    ring.style.top = cy + 'px';

    menuOpen = true;
    orb.classList.add('open');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!menuOpen) return;
      menu.classList.add('open');
      ring.classList.add('open');
    }));
  }

  function closeMenu() {
    menuOpen = false;
    if (!host) return;
    menu.classList.remove('open');
    ring.classList.remove('open');
    orb.classList.remove('open');
  }

  /* ---------- In-page tool panel ---------- */
  function placePanel() {
    const h = Math.min(PANEL_H, vh() - PAD * 2);
    panel.style.height = h + 'px';
    let x = pos.x + ORB + 12;
    if (x + PANEL_W > vw() - PAD) x = pos.x - 12 - PANEL_W;
    x = clamp(x, PAD, vw() - PANEL_W - PAD);
    const y = clamp(pos.y + ORB / 2 - h / 2, PAD, vh() - h - PAD);
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
  }

  function openPanel(tool) {
    if (!alive()) return teardown();
    if (!frame || currentTool !== tool.id) {
      frame?.remove();
      frame = document.createElement('iframe');
      frame.className = 'bt-frame';
      frame.title = tool.name;
      frame.allow = 'clipboard-read; clipboard-write';
      frame.src = chrome.runtime.getURL(`popup.html?embed=1&tool=${tool.id}`);
      panelBody.appendChild(frame);
      currentTool = tool.id;
    }
    titleEl.textContent = tool.name;
    headIcon.innerHTML = tool.icon;
    placePanel();
    panelOpen = true;
    panel.classList.add('open');
  }

  function closePanel() {
    panelOpen = false;
    if (!host) return;
    panel.classList.remove('open');
    // Unload the tool after the fade so its timers stop
    setTimeout(() => {
      if (panelOpen) return;
      frame?.remove();
      frame = null;
      currentTool = null;
    }, 220);
  }

  /* ---------- Show / hide ---------- */
  function setVisible(on) {
    if (on) {
      if (!host) build();
      host.style.display = '';
    } else if (host) {
      closeMenu();
      closePanel();
      host.style.display = 'none';
    }
  }

  // Click outside (or Esc) closes the radial menu
  document.addEventListener('pointerdown', (e) => {
    if (menuOpen && host && !e.composedPath().includes(host)) closeMenu();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) closeMenu();
  }, true);

  window.addEventListener('resize', () => {
    if (!host) return;
    if (menuOpen) closeMenu();
    placeOrb();
    if (panelOpen) placePanel();
  });

  function start() {
    chrome.storage.local.get(['floatingButton', 'floatPos']).then(({ floatingButton, floatPos }) => {
      if (validPos(floatPos)) pos = floatPos;
      setVisible(floatingButton !== false);
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.floatingButton) setVisible(changes.floatingButton.newValue !== false);
      if (changes.floatPos && !drag && validPos(changes.floatPos.newValue) && host) {
        pos = changes.floatPos.newValue;
        placeOrb();
        if (panelOpen) placePanel();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
