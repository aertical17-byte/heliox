/* heliox — navigation, actions, palette, popovers */

import {
  $,
  $$,
  esc,
  icon,
  faviconFor,
  hostOf,
  parseUrl,
  state,
  ui,
  perf,
  activeWs,
  findTab,
  currentTab,
  splitTab,
  allTabs,
  mkTab,
  uid,
  saveState,
  KEY,
  WS_COLORS,
  blockedFor,
  fingerprintFor,
  normalizeUrl,
  stripTracking,
  titleForUrl,
  clamp,
} from "./core.js";
import {
  applyFrame,
  syncToggles,
  renderAll,
  renderSidebar,
  renderToolbar,
  renderViewport,
  renderPerf,
  renderStatus,
  drawSpark,
} from "./render.js";

/* ---------- toast ---------- */

export function toast(msg, url) {
  const box = $("#toasts");
  if (!box) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `${url ? faviconFor(url, 13) : ""}<span>${esc(msg)}</span>`;
  box.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 220);
  }, 2500);
}

/* ---------- paint + loading ---------- */

export function paint() {
  renderAll();
  ensureVisiblePages();
}

export function ensureVisiblePages() {
  const t = currentTab();
  if (t) ensurePage(t);
  const s = splitTab();
  if (s) ensurePage(s);
}

function ensurePage(tab) {
  const p = parseUrl(tab.url);
  if (p.internal) {
    if (p.path === "search") ensureSearch(tab, p.params.get("q") || "");
    return;
  }
  if (!tab.page || tab.page.url !== tab.url) loadExternal(tab);
}

async function loadExternal(tab) {
  const url = tab.url;
  if (tab._loadingUrl === url) return;
  tab._loadingUrl = url;
  tab.loading = true;
  tab.page = { kind: "reader", status: "loading", url };
  renderSidebar();
  renderToolbar();

  try {
    const res = await fetch(`/api/read?url=${encodeURIComponent(url)}`, { headers: { accept: "application/json" } });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (tab.url !== url) return;
    if (!res.ok || !data || !data.content) throw new Error((data && data.error) || "unreachable");

    tab.page = {
      kind: "reader",
      status: "ready",
      url,
      title: data.title || hostOf(url),
      content: data.content,
      fallback: !!data.fallback,
    };
    tab.title = String(data.title || hostOf(url)).trim().slice(0, 150) || hostOf(url);
    tab.loading = false;

    if (!tab._counted) {
      tab._counted = true;
      state.stats.blocked += blockedFor(url);
      state.stats.fingerprint += fingerprintFor(url);
    }
    state.history = state.history.filter((h) => h.url !== url);
    state.history.unshift({ url, title: tab.title, ts: Date.now() });
    state.history = state.history.slice(0, 120);
    saveState();
  } catch (e) {
    if (tab.url !== url) return;
    tab.page = { kind: "reader", status: "error", url, error: String((e && e.message) || "unreachable") };
    tab.loading = false;
  } finally {
    if (tab._loadingUrl === url) tab._loadingUrl = null;
    if (tab.url === url) {
      renderSidebar();
      renderToolbar();
      renderViewport();
      renderStatus();
    }
  }
}

async function ensureSearch(tab, q) {
  const target = `heliox://search?q=${encodeURIComponent(q)}`;
  if (tab.page && tab.page.kind === "search" && tab.page.q === q && tab.page.url === tab.url) return;

  tab.page = { kind: "search", status: "loading", q, url: tab.url, results: [] };
  tab.loading = true;
  tab.title = `Search · ${q}`;
  renderSidebar();
  renderToolbar();

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (tab.url !== target) return;
    tab.page = { kind: "search", status: "ready", q, url: tab.url, results: (data && data.results) || [] };
    tab.loading = false;
  } catch {
    if (tab.url !== target) return;
    tab.page = { kind: "search", status: "error", q, url: tab.url, results: [] };
    tab.loading = false;
  }

  renderSidebar();
  renderToolbar();
  if (currentTab() === tab || splitTab() === tab) renderViewport();
  renderStatus();
}

/* ---------- navigation ---------- */

export function navigate(tab, raw, opts = {}) {
  if (!tab) return;
  let url = String(raw || "").trim();
  if (!url) return;

  if (!url.startsWith("heliox://")) {
    const normalized = normalizeUrl(url);
    url = normalized || `heliox://search?q=${encodeURIComponent(url)}`;
  }
  if (url.startsWith("http://") && state.settings.httpsOnly) url = url.replace(/^http:/, "https:");
  if (/^https?:\/\//.test(url) && state.settings.stripParams) url = stripTracking(url);

  if (opts.push !== false) {
    tab.history = tab.history.slice(0, tab.hIndex + 1);
    if (tab.history[tab.history.length - 1] !== url) tab.history.push(url);
    tab.hIndex = tab.history.length - 1;
  }

  tab.url = url;
  tab.page = null;
  tab.loading = !url.startsWith("heliox://");
  tab.title = titleForUrl(url);
  tab._counted = false;

  ui.editing = false;
  hideSuggestions();
  closePopover();
  saveState();
  paint();
}

export function goBack() {
  const tab = currentTab();
  if (!tab || tab.hIndex <= 0) return;
  tab.hIndex--;
  tab.url = tab.history[tab.hIndex];
  tab.page = null;
  tab.loading = !tab.url.startsWith("heliox://");
  tab.title = titleForUrl(tab.url);
  saveState();
  paint();
}

export function goForward() {
  const tab = currentTab();
  if (!tab || tab.hIndex >= tab.history.length - 1) return;
  tab.hIndex++;
  tab.url = tab.history[tab.hIndex];
  tab.page = null;
  tab.loading = !tab.url.startsWith("heliox://");
  tab.title = titleForUrl(tab.url);
  saveState();
  paint();
}

export function reload() {
  const tab = currentTab();
  if (!tab) return;
  tab.page = null;
  tab.loading = !tab.url.startsWith("heliox://");
  tab._counted = false;
  paint();
}

export function openInternal(path) {
  navigate(currentTab(), `heliox://${path}`);
}

/* ---------- tabs ---------- */

export function newTab(url = "heliox://start") {
  const ws = activeWs();
  const tab = mkTab(url);
  const idx = ws.tabs.findIndex((t) => t.id === state.activeTab);
  ws.tabs.splice(idx >= 0 ? idx + 1 : ws.tabs.length, 0, tab);
  ws.last = tab.id;
  state.activeTab = tab.id;
  ui.tabQuery = "";
  const search = $("#tabSearch");
  if (search) search.value = "";
  saveState();
  paint();
}

export function activateTab(id) {
  const found = findTab(id);
  if (!found) return;
  state.activeWorkspace = found.ws.id;
  state.activeTab = id;
  found.ws.last = id;
  if (found.tab.sleeping) {
    found.tab.sleeping = false;
    found.tab.page = null;
  }
  ui.editing = false;
  closePopover();
  saveState();
  paint();
}

export function closeTab(id) {
  const found = findTab(id);
  if (!found) return;
  const ws = found.ws;
  const idx = ws.tabs.findIndex((t) => t.id === id);
  if (idx < 0) return;
  ws.tabs.splice(idx, 1);

  if (state.split.tabId === id) {
    state.split.on = false;
    state.split.tabId = null;
  }
  if (state.activeTab === id) {
    state.activeWorkspace = ws.id;
    const next = ws.tabs[Math.min(idx, ws.tabs.length - 1)];
    if (next) {
      state.activeTab = next.id;
      ws.last = next.id;
    } else {
      const t = mkTab("heliox://start");
      ws.tabs.push(t);
      state.activeTab = t.id;
      ws.last = t.id;
    }
  }
  saveState();
  paint();
}

export function closeOthers(id) {
  const found = findTab(id);
  if (!found) return;
  const ws = found.ws;
  ws.tabs = ws.tabs.filter((t) => t.id === id || t.pinned);
  state.activeTab = id;
  ws.last = id;
  if (state.split.tabId && state.split.tabId !== id) {
    state.split.on = false;
    state.split.tabId = null;
  }
  saveState();
  paint();
}

export function togglePin(id) {
  const found = findTab(id);
  if (!found) return;
  found.tab.pinned = !found.tab.pinned;
  saveState();
  renderSidebar();
  closePopover();
}

export function toggleMute(id) {
  const found = findTab(id);
  if (!found) return;
  found.tab.muted = !found.tab.muted;
  saveState();
  renderSidebar();
  closePopover();
}

export function sleepTab(id) {
  const found = findTab(id);
  if (!found) return;
  if (id === state.activeTab) {
    toast("The active tab stays awake");
    return;
  }
  found.tab.sleeping = true;
  found.tab.page = null;
  found.tab.loading = false;
  if (state.split.tabId === id) {
    state.split.on = false;
    state.split.tabId = null;
  }
  saveState();
  renderSidebar();
  renderPerf();
  renderViewport();
  renderToolbar();
  toast("Tab asleep", found.tab.url);
}

export function sleepAll() {
  let n = 0;
  allTabs().forEach((t) => {
    if (t.id === state.activeTab) return;
    t.sleeping = true;
    t.page = null;
    t.loading = false;
    n++;
  });
  if (state.split.tabId && state.split.tabId !== state.activeTab) {
    state.split.on = false;
    state.split.tabId = null;
  }
  saveState();
  paint();
  toast(`${n} tab${n === 1 ? "" : "s"} asleep`);
}

/* ---------- chrome ---------- */

export function toggleSidebar() {
  ui.sidebarHidden = !ui.sidebarHidden;
  state.settings.sidebarHidden = ui.sidebarHidden;
  closePopover();
  applyFrame();
  syncToggles();
  saveState();
}

export function togglePerf() {
  ui.perfOpen = !ui.perfOpen;
  closePopover();
  renderPerf();
  renderSidebar();
  renderToolbar();
  if (ui.perfOpen) requestAnimationFrame(drawSpark);
}

export function toggleSplit() {
  closePopover();
  if (state.split.on) {
    state.split.on = false;
    state.split.tabId = null;
  } else {
    const ws = activeWs();
    let other = ws.tabs.find((t) => t.id !== state.activeTab && !t.sleeping) || ws.tabs.find((t) => t.id !== state.activeTab);
    if (!other) {
      other = mkTab("heliox://start");
      ws.tabs.push(other);
    }
    state.split.tabId = other.id;
    state.split.on = true;
  }
  saveState();
  paint();
}

export function toggleFocus() {
  ui.focus = !ui.focus;
  closePopover();
  closePalette();
  applyFrame();
  if (ui.focus) toast("Focus mode — esc to exit");
}

export function toggleTheme() {
  state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
  applyFrame();
  $$("[data-theme-set]").forEach((b) => b.classList.toggle("on", b.dataset.themeSet === state.settings.theme));
  saveState();
  drawSpark();
}

export function setAccent(hex) {
  state.settings.accent = hex;
  applyFrame();
  $$("[data-accent]").forEach((b) => b.classList.toggle("on", b.dataset.accent.toLowerCase() === hex.toLowerCase()));
  saveState();
  drawSpark();
}

const TOGGLE_MAP = {
  block: "blockTrackers",
  fingerprint: "blockFingerprint",
  strip: "stripParams",
  https: "httpsOnly",
  images: "images",
  pulse: "pulse",
  battery: "battery",
  restore: "restoreTabs",
};

export function toggleSetting(key) {
  if (key === "sidebar") {
    toggleSidebar();
    return;
  }
  const sk = TOGGLE_MAP[key];
  if (!sk) return;
  state.settings[sk] = !state.settings[sk];
  applyFrame();
  syncToggles();
  saveState();
  if (sk === "images" && currentTab()) renderViewport();
  if (sk === "blockTrackers" || sk === "blockFingerprint") {
    renderToolbar();
    renderStatus();
  }
  drawSpark();
}

export function readerScale(dir) {
  ui.readerScale = clamp(ui.readerScale + dir * 0.08, 0.85, 1.35);
  document.documentElement.style.setProperty("--read-scale", String(ui.readerScale));
}

export function bookmark() {
  const tab = currentTab();
  if (!tab) return;
  const i = state.bookmarks.indexOf(tab.url);
  if (i >= 0) {
    state.bookmarks.splice(i, 1);
    toast("Bookmark removed");
  } else {
    state.bookmarks.push(tab.url);
    toast("Bookmarked", tab.url);
  }
  saveState();
  renderToolbar();
  closePopover();
}

export function copyUrl() {
  const tab = currentTab();
  if (!tab) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(tab.url).then(() => toast("Address copied")).catch(() => toast("Copy was blocked"));
  } else {
    toast("Copy is unavailable here");
  }
  closePopover();
}

export function openExternal(url) {
  if (!url || url.startsWith("heliox://")) {
    toast("That page lives inside heliox");
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
  closePopover();
}

export function clearHistory() {
  state.history = [];
  saveState();
  toast("History cleared");
}

export function resetData() {
  if (!window.confirm("Reset heliox to its first-run state? Tabs, settings and history will be cleared.")) return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  location.reload();
}

/* ---------- workspaces ---------- */

export function setWorkspace(id) {
  const ws = state.workspaces.find((w) => w.id === id);
  if (!ws) return;
  state.activeWorkspace = ws.id;
  if (!ws.tabs.length) ws.tabs.push(mkTab("heliox://start"));
  state.activeTab = ws.last && ws.tabs.some((t) => t.id === ws.last) ? ws.last : ws.tabs[0].id;
  state.split.on = false;
  state.split.tabId = null;
  closePopover();
  saveState();
  paint();
  toast(`Workspace “${ws.name}”`);
}

export function createWorkspace(name) {
  const clean = String(name || "").trim();
  if (!clean) return;
  const ws = {
    id: uid(),
    name: clean.slice(0, 24),
    color: WS_COLORS[state.workspaces.length % WS_COLORS.length],
    tabs: [],
    last: null,
  };
  const t = mkTab("heliox://start");
  ws.tabs.push(t);
  ws.last = t.id;
  state.workspaces.push(ws);
  state.activeWorkspace = ws.id;
  state.activeTab = t.id;
  closePopover();
  saveState();
  paint();
  toast(`Workspace “${ws.name}” created`);
}

/* ---------- popovers ---------- */

export function openPopover(html, anchor, opts = {}) {
  const pop = $("#popover");
  if (!pop) return;
  pop.innerHTML = html;
  pop.hidden = false;

  const rect =
    anchor instanceof Element
      ? anchor.getBoundingClientRect()
      : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };

  pop.style.left = "0px";
  pop.style.top = "0px";
  const pr = pop.getBoundingClientRect();

  let left = opts.align === "right" ? rect.right - pr.width : rect.left;
  left = clamp(left, 8, Math.max(8, window.innerWidth - pr.width - 8));

  let top;
  if (opts.atCursor) {
    top = clamp(rect.top, 8, Math.max(8, window.innerHeight - pr.height - 8));
  } else {
    top = rect.bottom + 6;
    if (top + pr.height > window.innerHeight - 8) top = Math.max(8, rect.top - pr.height - 6);
  }

  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  ui.popoverAnchor = anchor instanceof Element ? anchor : null;
  syncToggles();
}

export function closePopover() {
  const pop = $("#popover");
  if (!pop) return;
  pop.hidden = true;
  pop.innerHTML = "";
  ui.popoverAnchor = null;
}

export function openWorkspaceMenu(anchor) {
  const html = `<div class="pop-head">Workspaces</div>
    ${state.workspaces
      .map(
        (ws) => `<button class="pop-item" data-act="set-workspace" data-ws="${ws.id}">
          <span class="pop-dot" style="background:${ws.color}"></span>
          <span class="pop-body">${esc(ws.name)}</span>
          <span class="mono" style="font-size:8.5px;color:var(--text-4)">${ws.tabs.length}</span>
          ${ws.id === state.activeWorkspace ? `<span class="pop-check">${icon("check", 12)}</span>` : ""}
        </button>`
      )
      .join("")}
    <div class="pop-sep"></div>
    <div class="pop-new"><input id="wsNew" placeholder="New workspace" maxlength="24" autocomplete="off"><button data-act="new-workspace">Add</button></div>`;
  openPopover(html, anchor);
}

export function openShieldMenu(anchor) {
  const tab = currentTab();
  const n = blockedFor(tab.url);
  const fp = fingerprintFor(tab.url);
  const html = `<div class="pop-head">Privacy · ${esc(hostOf(tab.url))}</div>
    <div class="pop-stats">
      <div class="pop-stat"><div class="n">${n}</div><div class="l">trackers blocked</div></div>
      <div class="pop-stat"><div class="n">${fp}</div><div class="l">fingerprint attempts</div></div>
    </div>
    <button class="pop-toggle" data-toggle="block">Block trackers<span class="switch ${state.settings.blockTrackers ? "on" : ""}" aria-hidden="true"><span></span></span></button>
    <button class="pop-toggle" data-toggle="fingerprint">Block fingerprinting<span class="switch ${state.settings.blockFingerprint ? "on" : ""}" aria-hidden="true"><span></span></span></button>
    <button class="pop-toggle" data-toggle="strip">Strip tracking parameters<span class="switch ${state.settings.stripParams ? "on" : ""}" aria-hidden="true"><span></span></span></button>
    <button class="pop-toggle" data-toggle="https">HTTPS only<span class="switch ${state.settings.httpsOnly ? "on" : ""}" aria-hidden="true"><span></span></span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="open-privacy"><span class="pop-ico">${icon("shield", 14)}</span><span class="pop-body">Privacy dashboard</span>${icon("arrowRight", 12)}</button>`;
  openPopover(html, anchor);
}

export function openProfileMenu(anchor) {
  const html = `<div class="pop-head">heliox 0.1</div>
    <button class="pop-item" data-act="toggle-theme"><span class="pop-ico">${icon(state.settings.theme === "dark" ? "sun" : "moon", 14)}</span><span class="pop-body">${state.settings.theme === "dark" ? "Light theme" : "Dark theme"}</span></button>
    <button class="pop-item" data-act="open-settings"><span class="pop-ico">${icon("settings", 14)}</span><span class="pop-body">Settings</span></button>
    <button class="pop-item" data-act="open-shortcuts"><span class="pop-ico">${icon("keyboard", 14)}</span><span class="pop-body">Keyboard shortcuts</span></button>
    <button class="pop-item" data-act="toggle-perf"><span class="pop-ico">${icon("gauge", 14)}</span><span class="pop-body">Performance</span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="open-start"><span class="pop-ico">${icon("arc", 14)}</span><span class="pop-body">Start page</span></button>
    <button class="pop-item danger" data-act="reset-data"><span class="pop-ico">${icon("trash", 14)}</span><span class="pop-body">Reset demo data</span></button>`;
  openPopover(html, anchor, { align: "right" });
}

export function openSiteMenu(anchor) {
  const tab = currentTab();
  const bookmarked = state.bookmarks.includes(tab.url);
  const html = `<div class="pop-head">${esc(hostOf(tab.url))}</div>
    <button class="pop-item" data-act="copy-url"><span class="pop-ico">${icon("copy", 14)}</span><span class="pop-body">Copy address</span></button>
    <button class="pop-item" data-act="open-external" data-url="${esc(tab.url)}"><span class="pop-ico">${icon("external", 14)}</span><span class="pop-body">Open in your browser</span></button>
    <button class="pop-item" data-act="toggle-split"><span class="pop-ico">${icon("split", 14)}</span><span class="pop-body">Split view</span></button>
    <button class="pop-item" data-act="bookmark"><span class="pop-ico">${icon("star", 14)}</span><span class="pop-body">${bookmarked ? "Remove bookmark" : "Bookmark"}</span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="reader-scale" data-dir="-1"><span class="pop-ico">${icon("minus", 14)}</span><span class="pop-body">Smaller text</span></button>
    <button class="pop-item" data-act="reader-scale" data-dir="1"><span class="pop-ico">${icon("plus", 14)}</span><span class="pop-body">Larger text</span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="open-settings"><span class="pop-ico">${icon("settings", 14)}</span><span class="pop-body">Settings</span></button>`;
  openPopover(html, anchor, { align: "right" });
}

export function openSplitMenu(anchor) {
  const tab = currentTab();
  const tabs = activeWs().tabs.filter((t) => t.id !== tab.id);
  const html = `<div class="pop-head">Split with</div>
    ${
      tabs.length
        ? tabs
            .map(
              (t) => `<button class="pop-item" data-act="set-split" data-tab="${t.id}">
                ${faviconFor(t.url, 14)}
                <span class="pop-body">${esc(t.title)}</span>
                ${t.id === state.split.tabId ? `<span class="pop-check">${icon("check", 12)}</span>` : ""}
              </button>`
            )
            .join("")
        : `<div class="tab-empty" style="padding:8px">Every other tab is already in the split.</div>`
    }
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="new-split-tab"><span class="pop-ico">${icon("plus", 14)}</span><span class="pop-body">New tab in split</span></button>`;
  openPopover(html, anchor);
}

export function openTabMenu(id, x, y) {
  const found = findTab(id);
  if (!found) return;
  const t = found.tab;
  const html = `<div class="pop-head">${esc(t.title)}</div>
    <button class="pop-item" data-act="pin-tab" data-tab="${t.id}"><span class="pop-ico">${icon("pin", 14)}</span><span class="pop-body">${t.pinned ? "Unpin tab" : "Pin tab"}</span></button>
    <button class="pop-item" data-act="mute-tab" data-tab="${t.id}"><span class="pop-ico">${icon(t.muted ? "volume" : "mute", 14)}</span><span class="pop-body">${t.muted ? "Unmute" : "Mute"}</span></button>
    <button class="pop-item" data-act="sleep-tab" data-tab="${t.id}"><span class="pop-ico">${icon("moon", 14)}</span><span class="pop-body">Sleep tab</span></button>
    <div class="pop-sep"></div>
    <button class="pop-item" data-act="close-tab" data-tab="${t.id}"><span class="pop-ico">${icon("close", 14)}</span><span class="pop-body">Close tab</span><span class="kbd">⌥W</span></button>
    <button class="pop-item" data-act="close-others" data-tab="${t.id}"><span class="pop-ico">${icon("trash", 14)}</span><span class="pop-body">Close other tabs</span></button>`;
  openPopover(html, { x, y }, { atCursor: true });
}

/* ---------- palette ---------- */

let paletteFiltered = [];

function paletteItems() {
  const t = currentTab();
  const items = [];
  const add = (group, label, opts = {}) => items.push({ group, label, ...opts });

  add("Actions", "New tab", { icon: "plus", hint: "⌥T", run: () => newTab() });
  add("Actions", "Toggle sidebar", { icon: "sidebar", hint: "⌘B", run: () => toggleSidebar() });
  add("Actions", "Split view", { icon: "split", hint: "⌥S", run: () => toggleSplit() });
  add("Actions", "Focus mode", { icon: "focus", hint: "⌥Z", run: () => toggleFocus() });
  add("Actions", "Performance panel", { icon: "gauge", hint: "⌥P", run: () => togglePerf() });
  add("Actions", "Settings", { icon: "settings", run: () => openInternal("settings") });
  add("Actions", "Keyboard shortcuts", { icon: "keyboard", run: () => openInternal("shortcuts") });
  add("Actions", "Privacy dashboard", { icon: "shield", run: () => openInternal("privacy") });
  add("Actions", "Start page", { icon: "arc", run: () => openInternal("start") });
  add("Actions", "Toggle theme", { icon: state.settings.theme === "dark" ? "sun" : "moon", run: () => toggleTheme() });
  add("Actions", t.pinned ? "Unpin current tab" : "Pin current tab", { icon: "pin", run: () => togglePin(t.id) });
  add("Actions", t.muted ? "Unmute current tab" : "Mute current tab", { icon: "mute", run: () => toggleMute(t.id) });
  add("Actions", "Sleep background tabs", { icon: "moon", run: () => sleepAll() });
  add("Actions", "Copy current address", { icon: "copy", run: () => copyUrl() });
  add("Actions", "Open page in your browser", { icon: "external", run: () => openExternal(t.url) });
  add("Actions", "Close current tab", { icon: "close", hint: "⌥W", run: () => closeTab(t.id) });

  state.workspaces.forEach((ws) =>
    add("Workspaces", ws.name, { dot: ws.color, hint: `${ws.tabs.length}`, run: () => setWorkspace(ws.id) })
  );

  allTabs().forEach((tab) =>
    add("Tabs", tab.title, { fav: tab.url, hint: hostOf(tab.url), run: () => activateTab(tab.id) })
  );

  return items;
}

export function openPalette() {
  const p = $("#palette");
  const scrim = $("#paletteScrim");
  const input = $("#paletteInput");
  if (!p || !scrim || !input) return;
  ui.palette = true;
  ui.paletteIndex = 0;
  p.hidden = false;
  scrim.hidden = false;
  input.value = "";
  renderPalette();
  setTimeout(() => input.focus(), 20);
}

export function closePalette() {
  const p = $("#palette");
  const scrim = $("#paletteScrim");
  if (p) p.hidden = true;
  if (scrim) scrim.hidden = true;
  ui.palette = false;
}

export function renderPalette() {
  const box = $("#paletteResults");
  const input = $("#paletteInput");
  if (!box || !input) return;
  const q = input.value.trim().toLowerCase();
  const all = paletteItems();
  paletteFiltered = (q ? all.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)) : all).slice(0, 40);
  ui.paletteIndex = clamp(ui.paletteIndex, 0, Math.max(0, paletteFiltered.length - 1));

  let html = "";
  let last = "";
  paletteFiltered.forEach((it, i) => {
    if (it.group !== last) {
      html += `<div class="pal-group">${esc(it.group)}</div>`;
      last = it.group;
    }
    const lead = it.fav
      ? faviconFor(it.fav, 14)
      : it.dot
      ? `<span class="pop-dot" style="background:${it.dot}"></span>`
      : `<span class="pal-ico">${icon(it.icon || "arrowRight", 14)}</span>`;
    html += `<button class="pal-item ${i === ui.paletteIndex ? "active" : ""}" data-pal-index="${i}">
      ${lead}
      <span class="pal-label">${esc(it.label)}</span>
      ${it.hint ? `<span class="pal-sub">${esc(it.hint)}</span>` : ""}
    </button>`;
  });

  box.innerHTML = html || `<div class="pal-empty">Nothing matches that.</div>`;
  const count = $("#paletteCount");
  if (count) count.textContent = `${paletteFiltered.length} results`;
  const active = $(".pal-item.active", box);
  if (active) active.scrollIntoView({ block: "nearest" });
}

export function runPalette(i) {
  const item = paletteFiltered[i];
  if (!item) return;
  closePalette();
  item.run();
}

/* ---------- suggestions ---------- */

function buildSuggestions(q) {
  const needle = q.toLowerCase();
  const items = [];
  allTabs()
    .filter((t) => t.id !== state.activeTab && (t.title.toLowerCase().includes(needle) || t.url.toLowerCase().includes(needle)))
    .slice(0, 3)
    .forEach((t) => items.push({ kind: "tab", label: t.title, sub: hostOf(t.url), tabId: t.id, url: t.url }));

  const direct = normalizeUrl(q);
  if (direct) items.push({ kind: "go", label: `Go to ${q}`, sub: "address", url: direct });
  else items.push({ kind: "search", label: `Search for “${q}”`, sub: "web", url: `heliox://search?q=${encodeURIComponent(q)}` });
  return items;
}

export function renderSuggestions(q) {
  const box = $("#suggestions");
  if (!box) return;
  if (!ui.editing || !q.trim()) {
    hideSuggestions();
    return;
  }
  ui.sugItems = buildSuggestions(q);
  ui.sugIndex = clamp(ui.sugIndex, -1, ui.sugItems.length - 1);
  box.innerHTML = ui.sugItems
    .map(
      (it, i) => `<button class="sug ${i === ui.sugIndex ? "active" : ""}" data-sug-index="${i}">
        <span class="sug-ico">${it.kind === "tab" ? faviconFor(it.url, 14) : icon(it.kind === "search" ? "search" : "globe", 14)}</span>
        <span class="sug-label">${esc(it.label)}</span>
        <span class="sug-sub">${esc(it.sub)}</span>
      </button>`
    )
    .join("");
  box.hidden = false;
}

export function hideSuggestions() {
  const box = $("#suggestions");
  if (box) {
    box.hidden = true;
    box.innerHTML = "";
  }
  ui.sugItems = [];
  ui.sugIndex = -1;
}

export function runSuggestion(i) {
  const it = ui.sugItems[i];
  if (!it) return;
  ui.editing = false;
  hideSuggestions();
  const omni = $("#omnibox");
  if (omni) omni.classList.remove("editing");
  if (it.kind === "tab") activateTab(it.tabId);
  else navigate(currentTab(), it.url);
}

export function focusOmni() {
  const input = $("#urlInput");
  if (!input) return;
  ui.editing = true;
  ui.sugIndex = -1;
  const omni = $("#omnibox");
  if (omni) omni.classList.add("editing");
  input.value = currentTab().url;
  input.focus();
  input.select();
  hideSuggestions();
}

/* ---------- action router ---------- */

export function doAction(act, el) {
  switch (act) {
    case "new-tab":
      newTab();
      break;
    case "back":
      goBack();
      break;
    case "forward":
      goForward();
      break;
    case "reload":
      reload();
      break;
    case "toggle-sidebar":
      toggleSidebar();
      break;
    case "toggle-perf":
      togglePerf();
      break;
    case "toggle-split":
      toggleSplit();
      break;
    case "focus-mode":
      toggleFocus();
      break;
    case "workspace-menu":
      openWorkspaceMenu(el);
      break;
    case "shield-menu":
      openShieldMenu(el);
      break;
    case "profile":
      openProfileMenu(el);
      break;
    case "site-menu":
      openSiteMenu(el);
      break;
    case "split-menu":
      openSplitMenu(el);
      break;
    case "bookmark":
      bookmark();
      break;
    case "set-workspace":
      setWorkspace(el.dataset.ws);
      break;
    case "new-workspace": {
      const input = $("#wsNew");
      createWorkspace(input ? input.value : "");
      break;
    }
    case "set-split":
      state.split.tabId = el.dataset.tab;
      state.split.on = true;
      closePopover();
      saveState();
      paint();
      break;
    case "new-split-tab": {
      const ws = activeWs();
      const t = mkTab("heliox://start");
      ws.tabs.push(t);
      state.split.tabId = t.id;
      state.split.on = true;
      closePopover();
      saveState();
      paint();
      break;
    }
    case "open-settings":
      openInternal("settings");
      break;
    case "open-shortcuts":
      openInternal("shortcuts");
      break;
    case "open-privacy":
      openInternal("privacy");
      break;
    case "open-start":
      openInternal("start");
      break;
    case "open-external":
      openExternal(el.dataset.url);
      break;
    case "retry": {
      const found = findTab(el.dataset.tab);
      if (found) {
        found.tab.page = null;
        found.tab.loading = true;
        paint();
      }
      break;
    }
    case "sleep-tab":
      sleepTab(el.dataset.tab);
      break;
    case "sleep-all":
      sleepAll();
      break;
    case "reader-scale":
      readerScale(+(el.dataset.dir || 1));
      closePopover();
      break;
    case "scroll": {
      const target = document.getElementById(el.dataset.target);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      break;
    }
    case "clear-history":
      clearHistory();
      break;
    case "reset-data":
      resetData();
      break;
    case "toggle-theme":
      toggleTheme();
      closePopover();
      break;
    case "copy-url":
      copyUrl();
      break;
    case "extensions":
      toast("No extensions in this build");
      break;
    case "downloads":
      toast("No downloads yet");
      break;
    case "pin-tab":
      togglePin(el.dataset.tab);
      break;
    case "mute-tab":
      toggleMute(el.dataset.tab);
      break;
    case "close-tab":
      closePopover();
      closeTab(el.dataset.tab);
      break;
    case "close-others":
      closePopover();
      closeOthers(el.dataset.tab);
      break;
    case "close-popover":
      closePopover();
      break;
    case "palette":
      openPalette();
      break;
    default:
      break;
  }
}
