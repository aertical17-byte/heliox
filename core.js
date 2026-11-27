/* heliox — core state, helpers, icons */

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

export const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const uid = () => Math.random().toString(36).slice(2, 9);
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const hash = (s = "") => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};

/* icons — one stroke weight, one grid */

const svg = (body, size = 16, sw = 1.5) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  arc: `<path d="M4 16a8 8 0 1 1 16 0"/><circle cx="12" cy="16" r="2" fill="currentColor" stroke="none"/>`,
  back: `<path d="M15 18l-6-6 6-6"/>`,
  forward: `<path d="M9 18l6-6-6-6"/>`,
  reload: `<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  minus: `<path d="M5 12h14"/>`,
  chevron: `<path d="M6 9l6 6 6-6"/>`,
  chevronR: `<path d="M9 6l6 6-6 6"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.2-3.2"/>`,
  split: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>`,
  gauge: `<path d="M4.5 18a9 9 0 1 1 15 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.4" fill="currentColor" stroke="none"/>`,
  focus: `<path d="M4 9V6a2 2 0 0 1 2-2h3M20 9V6a2 2 0 0 0-2-2h-3M4 15v3a2 2 0 0 0 2 2h3M20 15v3a2 2 0 0 1-2 2h-3"/>`,
  sidebar: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>`,
  shield: `<path d="M12 3l7 3v5c0 4.4-2.9 7.4-7 9-4.1-1.6-7-4.6-7-9V6l7-3z"/>`,
  star: `<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z"/>`,
  more: `<circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none"/>`,
  grid: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
  download: `<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  moon: `<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3a7 7 0 0 0 10 10.5z"/>`,
  mute: `<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>`,
  volume: `<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>`,
  pin: `<path d="M9 4h6l-.8 5.2L17 12H7l2.8-2.8L9 4z"/><path d="M12 12v8"/>`,
  external: `<path d="M14 4h6v6"/><path d="M20 4l-8 8"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>`,
  text: `<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>`,
  copy: `<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>`,
  settings: `<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M1 14h6M9 8h6M17 16h6"/>`,
  keyboard: `<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/>`,
  command: `<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  check: `<path d="M20 6L9 17l-5-5"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>`,
  lock: `<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
  link: `<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>`,
  trash: `<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>`,
  arrowRight: `<path d="M5 12h14M13 6l6 6-6 6"/>`,
  arrowUp: `<path d="M12 19V5M6 11l6-6 6 6"/>`,
  workspace: `<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>`,
  bolt: `<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>`,
  reader: `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/>`,
  sleep: `<path d="M4 6h9l-9 9h9"/><path d="M14 14h6l-6 7h6"/>`,
};

export function icon(name, size = 16) {
  return svg(ICONS[name] || "", size);
}

export function fillIcons(root = document) {
  $$("[data-icon]", root).forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, +(el.dataset.size || 16));
  });
}

/* constants */

export const KEY = "heliox.v1";
export const WS_COLORS = ["#D8FF4F", "#8CC8FF", "#FF7A59", "#8FE3B4", "#F2C75C", "#E8E4D8"];
export const FAV_COLORS = ["#5F6B7A", "#7A6F5F", "#5F7A6B", "#6F5F7A", "#7A5F66", "#5F6F7A"];

export const DEFAULTS = {
  settings: {
    theme: "dark",
    accent: "#D8FF4F",
    blockTrackers: true,
    blockFingerprint: true,
    stripParams: true,
    httpsOnly: true,
    images: true,
    pulse: false,
    battery: false,
    restoreTabs: true,
    sidebarHidden: false,
    limiter: { cpu: 100, ram: 16, net: 100 },
  },
  stats: { blocked: 0, fingerprint: 0 },
};

export const SPEED_DIAL = [
  { name: "Hacker News", url: "https://news.ycombinator.com" },
  { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Helium" },
  { name: "GitHub", url: "https://github.com" },
  { name: "Are.na", url: "https://www.are.na" },
  { name: "Linear", url: "https://linear.app" },
  { name: "Figma", url: "https://www.figma.com" },
  { name: "Vercel", url: "https://vercel.com" },
  { name: "MDN", url: "https://developer.mozilla.org" },
];

/* url helpers */

export function parseUrl(url = "") {
  if (url.startsWith("heliox://")) {
    const rest = url.slice(9);
    const qi = rest.indexOf("?");
    const path = (qi >= 0 ? rest.slice(0, qi) : rest).replace(/\/+$/, "") || "start";
    return { internal: true, path, params: new URLSearchParams(qi >= 0 ? rest.slice(qi + 1) : "") };
  }
  try {
    const u = new URL(url);
    return { internal: false, host: u.hostname.replace(/^www\./, ""), url: u };
  } catch {
    return { internal: false, host: "" };
  }
}

export function hostOf(url = "") {
  if (url.startsWith("heliox://")) return "heliox";
  const p = parseUrl(url);
  return p.host || "site";
}

export function pathOf(url = "") {
  if (url.startsWith("heliox://")) {
    const p = parseUrl(url);
    return `//${p.path}${p.params.toString() ? "?" + p.params.toString() : ""}`;
  }
  try {
    const u = new URL(url);
    let s = u.pathname + u.search + u.hash;
    if (s === "/") s = "";
    return s;
  } catch {
    return "";
  }
}

const INTERNAL_TITLES = {
  start: "New tab",
  settings: "Settings",
  shortcuts: "Keyboard",
  privacy: "Privacy",
  search: "Search",
};

export function titleForUrl(url = "") {
  if (url.startsWith("heliox://")) {
    const p = parseUrl(url);
    if (p.path === "search") return `Search · ${p.params.get("q") || ""}`;
    return INTERNAL_TITLES[p.path] || "heliox";
  }
  return hostOf(url);
}

export function looksLikeUrl(v = "") {
  const s = v.trim();
  if (!s || /\s/.test(s)) return false;
  if (/^https?:\/\//i.test(s) || s.startsWith("heliox://")) return true;
  if (/^localhost(:\d+)?(\/|$)/i.test(s)) return true;
  return /^[\w-]+(\.[\w-]+)+(:\d+)?(\/|$)/.test(s);
}

export function normalizeUrl(v = "") {
  const s = v.trim();
  if (!s) return "";
  if (s.startsWith("heliox://")) return s;
  if (/^https?:\/\//i.test(s)) return s;
  if (looksLikeUrl(s)) return "https://" + s.replace(/^\/+/, "");
  return "";
}

export function stripTracking(url) {
  try {
    const u = new URL(url);
    const junk = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "igshid", "mc_cid", "mc_eid"];
    let changed = false;
    junk.forEach((k) => {
      if (u.searchParams.has(k)) {
        u.searchParams.delete(k);
        changed = true;
      }
    });
    return changed ? u.toString() : url;
  } catch {
    return url;
  }
}

/* tabs + workspaces */

export function mkTab(url, extra = {}) {
  return {
    id: uid(),
    url,
    title: titleForUrl(url),
    pinned: false,
    muted: false,
    sleeping: false,
    loading: false,
    history: [url],
    hIndex: 0,
    page: null,
    ...extra,
  };
}

export function seed() {
  const s = JSON.parse(JSON.stringify(DEFAULTS));
  const start = mkTab("heliox://start");
  const personal = {
    id: "w1",
    name: "Personal",
    color: WS_COLORS[0],
    tabs: [
      start,
      mkTab("https://news.ycombinator.com", { pinned: true }),
      mkTab("https://www.are.na", { pinned: true }),
      mkTab("https://github.com", { pinned: true }),
      mkTab("https://en.wikipedia.org/wiki/Helium"),
    ],
    last: start.id,
  };
  const workStart = mkTab("heliox://start");
  const work = {
    id: "w2",
    name: "Work",
    color: WS_COLORS[1],
    tabs: [workStart, mkTab("https://linear.app"), mkTab("https://vercel.com/dashboard"), mkTab("https://www.figma.com")],
    last: workStart.id,
  };
  const playStart = mkTab("heliox://start");
  const play = {
    id: "w3",
    name: "Play",
    color: WS_COLORS[2],
    tabs: [playStart, mkTab("https://radio.garden"), mkTab("https://www.coolors.co")],
    last: playStart.id,
  };
  return {
    version: 1,
    workspaces: [personal, work, play],
    activeWorkspace: personal.id,
    activeTab: start.id,
    split: { on: false, tabId: null, ratio: 0.5 },
    settings: s.settings,
    stats: s.stats,
    history: [],
    bookmarks: [],
  };
}

export function findTabIn(s, id) {
  for (const ws of s.workspaces) {
    const tab = ws.tabs.find((t) => t.id === id);
    if (tab) return { tab, ws };
  }
  return null;
}

export function normalize(s) {
  if (!s || !Array.isArray(s.workspaces) || !s.workspaces.length) return seed();
  s.settings = Object.assign({}, DEFAULTS.settings, s.settings || {});
  s.settings.limiter = Object.assign({}, DEFAULTS.settings.limiter, s.settings.limiter || {});
  s.stats = Object.assign({}, DEFAULTS.stats, s.stats || {});
  s.split = Object.assign({ on: false, tabId: null, ratio: 0.5 }, s.split || {});
  s.history = Array.isArray(s.history) ? s.history.slice(0, 120) : [];
  s.bookmarks = Array.isArray(s.bookmarks) ? s.bookmarks : [];
  s.workspaces.forEach((ws) => {
    ws.tabs = (ws.tabs || []).filter(Boolean);
    ws.tabs.forEach((t) => {
      t.history = Array.isArray(t.history) && t.history.length ? t.history : [t.url];
      t.hIndex = clamp(t.hIndex == null ? t.history.length - 1 : t.hIndex, 0, t.history.length - 1);
      t.page = null;
      t.loading = false;
    });
    if (!ws.color) ws.color = WS_COLORS[hash(ws.id) % WS_COLORS.length];
  });
  if (!findTabIn(s, s.activeTab)) {
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspace) || s.workspaces[0];
    s.activeWorkspace = ws.id;
    if (!ws.tabs.length) ws.tabs.push(mkTab("heliox://start"));
    s.activeTab = ws.tabs[0].id;
  }
  if (s.split.tabId && !findTabIn(s, s.split.tabId)) {
    s.split.on = false;
    s.split.tabId = null;
  }
  return s;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed();
    const saved = JSON.parse(raw);
    if (saved && saved.settings && saved.settings.restoreTabs === false) {
      const fresh = seed();
      fresh.settings = Object.assign({}, DEFAULTS.settings, saved.settings || {});
      fresh.settings.limiter = Object.assign({}, DEFAULTS.settings.limiter, saved.settings.limiter || {});
      return fresh;
    }
    return normalize(saved);
  } catch {
    return seed();
  }
}

export let state = loadState();

export const ui = {
  editing: false,
  sugIndex: -1,
  sugItems: [],
  palette: false,
  paletteIndex: 0,
  tabQuery: "",
  perfOpen: false,
  focus: false,
  sidebarHidden: !!state.settings.sidebarHidden || window.innerWidth < 900,
  readerScale: 1,
  popoverAnchor: null,
};

export const perf = {
  cpu: 12,
  ram: 486,
  net: 1.2,
  hist: Array.from({ length: 48 }, (_, i) => 8 + Math.sin(i / 5) * 2 + Math.random() * 2),
};

export function activeWs() {
  return state.workspaces.find((w) => w.id === state.activeWorkspace) || state.workspaces[0];
}
export function findTab(id) {
  return findTabIn(state, id);
}
export function currentTab() {
  const f = findTab(state.activeTab);
  return f ? f.tab : activeWs().tabs[0];
}
export function splitTab() {
  if (!state.split.on || !state.split.tabId) return null;
  const f = findTab(state.split.tabId);
  return f ? f.tab : null;
}
export function allTabs() {
  return state.workspaces.flatMap((w) => w.tabs);
}

export function blockedFor(url = "") {
  if (!state.settings.blockTrackers || url.startsWith("heliox://")) return 0;
  return (hash(hostOf(url)) % 17) + 2;
}
export function fingerprintFor(url = "") {
  if (!state.settings.blockFingerprint || url.startsWith("heliox://")) return 0;
  return hash(hostOf(url) + "fp") % 4;
}

export function faviconFor(url, size = 16) {
  if (!url || url.startsWith("heliox://")) {
    return `<span class="fav fav-internal" style="width:${size}px;height:${size}px">${icon("arc", Math.max(8, size - 3))}</span>`;
  }
  const host = hostOf(url);
  const letter = (host[0] || "?").toUpperCase();
  const color = FAV_COLORS[hash(host) % FAV_COLORS.length];
  return `<span class="fav" style="width:${size}px;height:${size}px;--fav:${color}"><i>${letter}</i><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy" onerror="this.remove()"></span>`;
}

export function saveState() {
  try {
    const clone = JSON.parse(JSON.stringify(state));
    clone.workspaces.forEach((ws) =>
      ws.tabs.forEach((t) => {
        delete t.page;
        delete t.loading;
        delete t._loadingUrl;
        delete t._counted;
      })
    );
    localStorage.setItem(KEY, JSON.stringify(clone));
  } catch {
    /* storage full or blocked — the demo keeps working in memory */
  }
}
