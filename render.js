/* heliox — chrome rendering */

import {
  $,
  $$,
  esc,
  icon,
  faviconFor,
  hostOf,
  pathOf,
  parseUrl,
  state,
  ui,
  perf,
  activeWs,
  currentTab,
  splitTab,
  allTabs,
  blockedFor,
} from "./core.js";
import { pageHTML } from "./views.js";

export function applyFrame() {
  const frame = $("#frame");
  if (!frame) return;
  const root = document.documentElement;
  root.dataset.theme = state.settings.theme;
  root.style.colorScheme = state.settings.theme;
  root.style.setProperty("--accent", state.settings.accent);
  frame.classList.toggle("pulse", !!state.settings.pulse);
  frame.classList.toggle("battery", !!state.settings.battery);
  frame.classList.toggle("sidebar-hidden", !!ui.sidebarHidden);
  frame.classList.toggle("focus", !!ui.focus);

  const scrim = $("#sidebarScrim");
  if (scrim) scrim.hidden = !(window.innerWidth <= 900 && !ui.sidebarHidden);
}

export function syncToggles() {
  const map = {
    block: "blockTrackers",
    fingerprint: "blockFingerprint",
    strip: "stripParams",
    https: "httpsOnly",
    images: "images",
    pulse: "pulse",
    battery: "battery",
    restore: "restoreTabs",
  };
  $$("[data-toggle]").forEach((el) => {
    const key = el.dataset.toggle;
    const on = key === "sidebar" ? !ui.sidebarHidden : !!state.settings[map[key]];
    el.classList.toggle("on", on);
    el.setAttribute("aria-checked", String(on));
    const inner = el.querySelector(".switch");
    if (inner) inner.classList.toggle("on", on);
  });
}

export function renderSidebar() {
  const ws = activeWs();
  const tab = currentTab();

  const name = $("#wsName");
  const count = $("#wsCount");
  const dot = $("#wsDot");
  if (name) name.textContent = ws.name;
  if (count) count.textContent = ws.tabs.length;
  if (dot) dot.style.background = ws.color || "var(--accent)";

  const pinned = ws.tabs.filter((t) => t.pinned);
  const label = $("#pinnedLabel");
  if (label) label.hidden = !pinned.length;
  const pcount = $("#pinnedCount");
  if (pcount) pcount.textContent = pinned.length;

  const pinBox = $("#pinned");
  if (pinBox) {
    pinBox.innerHTML = pinned
      .map(
        (t) => `<button class="pin-tab ${t.id === tab?.id ? "active" : ""}" data-tab="${t.id}" title="${esc(t.title)}" aria-label="${esc(t.title)}">
          ${faviconFor(t.url, 16)}
        </button>`
      )
      .join("");
  }

  const q = ui.tabQuery.trim().toLowerCase();
  let tabs = ws.tabs.filter((t) => !t.pinned);
  if (q) tabs = tabs.filter((t) => t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q));

  const tcount = $("#tabCount");
  if (tcount) tcount.textContent = q ? `${tabs.length}/${ws.tabs.filter((t) => !t.pinned).length}` : ws.tabs.filter((t) => !t.pinned).length;

  const list = $("#tablist");
  if (list) {
    list.innerHTML = tabs.length
      ? tabs
          .map(
            (t) => `<div class="tab ${t.id === tab?.id ? "active" : ""} ${t.sleeping ? "sleeping" : ""}" data-tab="${t.id}" role="tab" aria-selected="${t.id === tab?.id}" tabindex="0" draggable="true" title="${esc(t.title)}">
              ${faviconFor(t.url, 15)}
              <span class="tab-title">${esc(t.title)}</span>
              ${t.muted ? `<span class="tab-flag" title="Muted">${icon("mute", 11)}</span>` : ""}
              ${t.sleeping ? `<span class="tab-flag" title="Sleeping">${icon("moon", 11)}</span>` : ""}
              <span class="tab-tail">
                ${t.loading ? `<span class="spin"></span>` : `<button class="tab-x" data-close="${t.id}" title="Close tab" aria-label="Close ${esc(t.title)}">${icon("close", 11)}</button>`}
              </span>
            </div>`
          )
          .join("")
      : `<div class="tab-empty">${q ? "No tab matches that." : "No tabs here. Open one with ⌥T."}</div>`;
  }

  const splitBtn = document.querySelector('[data-act="toggle-split"]');
  const perfBtn = document.querySelector('.side-foot [data-act="toggle-perf"]');
  if (splitBtn) splitBtn.classList.toggle("on", state.split.on);
  if (perfBtn) perfBtn.classList.toggle("on", ui.perfOpen);
}

function urlStatic(tab) {
  if (!tab) return "";
  const p = parseUrl(tab.url);
  if (p.internal) {
    const q = p.params.get("q");
    return `<span class="u-lock">${icon("arc", 12)}</span><span class="u-host">heliox</span><span class="u-path">//${esc(p.path)}${q ? `?q=${esc(q)}` : ""}</span>`;
  }
  const secure = tab.url.startsWith("https:");
  return `<span class="u-lock">${icon(secure ? "lock" : "globe", 12)}</span><span class="u-host">${esc(hostOf(tab.url))}</span><span class="u-path">${esc(pathOf(tab.url))}</span>`;
}

export function renderToolbar() {
  const tab = currentTab();
  if (!tab) return;

  const back = $("#backBtn");
  const fwd = $("#forwardBtn");
  if (back) back.disabled = tab.hIndex <= 0;
  if (fwd) fwd.disabled = tab.hIndex >= tab.history.length - 1;

  const shieldCount = $("#shieldCount");
  const n = blockedFor(tab.url);
  if (shieldCount) shieldCount.textContent = n ? String(n) : "";
  const shield = $("#shieldBtn");
  if (shield) shield.title = n ? `Privacy — ${n} blocked on this page` : "Privacy";

  const star = $("#starBtn");
  if (star) star.classList.toggle("on", state.bookmarks.includes(tab.url));

  const stat = $("#urlStatic");
  if (stat) stat.innerHTML = urlStatic(tab);

  const input = $("#urlInput");
  if (input && !ui.editing) input.value = tab.url.startsWith("heliox://") ? "" : tab.url;

  const omni = $("#omnibox");
  if (omni) omni.classList.toggle("editing", ui.editing);

  const loading = !!tab.loading || !!splitTab()?.loading;
  const prog = $("#progress");
  if (prog) prog.hidden = !loading;

  const chipCpu = $("#chipCpu");
  const chipRam = $("#chipRam");
  if (chipCpu) chipCpu.textContent = `${Math.round(perf.cpu)}%`;
  if (chipRam) chipRam.textContent = `${Math.round(perf.ram)} MB`;
  const chip = $("#perfChip");
  if (chip) chip.classList.toggle("on", ui.perfOpen);

  document.title = `${tab.title || "heliox"} — heliox`;
}

function paneHead(tab) {
  return `<div class="pane-head">
    ${faviconFor(tab.url, 13)}
    <button class="split-pick" data-act="split-menu" title="Choose a tab for this pane">
      <span>${esc(tab.title)}</span>${icon("chevron", 10)}
    </button>
    <button class="icon-btn" data-act="toggle-split" title="Close split" aria-label="Close split">${icon("close", 13)}</button>
  </div>`;
}

export function renderViewport() {
  const vp = $("#viewport");
  const tab = currentTab();
  if (!vp || !tab) return;
  const second = splitTab();

  vp.classList.toggle("split", !!second);
  if (second) {
    vp.style.gridTemplateColumns = `${state.split.ratio}fr 5px ${1 - state.split.ratio}fr`;
    vp.innerHTML =
      `<div class="pane" data-pane-tab="${tab.id}">${pageHTML(tab)}</div>` +
      `<div class="divider" id="divider" role="separator" aria-label="Resize split view"></div>` +
      `<div class="pane" data-pane-tab="${second.id}">${paneHead(second)}${pageHTML(second)}</div>`;
  } else {
    vp.style.gridTemplateColumns = "";
    vp.innerHTML = `<div class="pane" data-pane-tab="${tab.id}">${pageHTML(tab)}</div>`;
  }
}

function heavyTabs() {
  return allTabs()
    .map((t) => ({ tab: t, mb: 38 + (t.id.charCodeAt(0) * 7 + t.id.charCodeAt(1) * 13) % 150 + (t.id === state.activeTab ? 55 : 0) }))
    .sort((a, b) => b.mb - a.mb)
    .slice(0, 3);
}

export function renderPerf() {
  const panel = $("#perfPanel");
  if (!panel) return;
  panel.hidden = !ui.perfOpen;

  const s = state.settings;
  const l = s.limiter;
  const set = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  set("limCpu", `${l.cpu}%`);
  set("limRam", `${l.ram}G`);
  set("limNet", `${l.net}`);
  set("limitState", l.cpu < 100 || l.ram < 16 || l.net < 100 ? "on" : "off");

  const pulse = $("#pulseSwitch");
  const battery = $("#batterySwitch");
  if (pulse) pulse.classList.toggle("on", !!s.pulse);
  if (battery) battery.classList.toggle("on", !!s.battery);

  const rows = heavyTabs();
  const box = $("#heavyTabs");
  if (box) {
    box.innerHTML = rows.length
      ? rows
          .map(
            ({ tab, mb }) => `<div class="heavy-row">
              ${faviconFor(tab.url, 14)}
              <div class="heavy-body">
                <div class="heavy-title">${esc(tab.title)}</div>
                <div class="heavy-mb">${mb} MB · ${esc(hostOf(tab.url))}</div>
              </div>
              ${
                tab.id === state.activeTab
                  ? `<span class="mono" style="font-size:8px;color:var(--text-4)">ACTIVE</span>`
                  : `<button class="heavy-sleep" data-act="sleep-tab" data-tab="${tab.id}" title="Sleep this tab" aria-label="Sleep this tab">${icon("moon", 12)}</button>`
              }
            </div>`
          )
          .join("")
      : `<div class="tab-empty" style="padding:6px 0">No heavy tabs.</div>`;
  }
  const hc = $("#heavyCount");
  if (hc) hc.textContent = rows.length;

  syncToggles();
  if (ui.perfOpen) requestAnimationFrame(drawSpark);
}

export function renderStatus() {
  const blocked = $("#statusBlocked");
  if (blocked) blocked.textContent = `${state.stats.blocked} blocked`;
  updateClock();
}

export function updateClock() {
  const el = $("#clock");
  if (!el) return;
  const d = new Date();
  el.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function renderAll() {
  applyFrame();
  renderSidebar();
  renderToolbar();
  renderViewport();
  renderPerf();
  renderStatus();
}

/* sparkline */

export function drawSpark() {
  const canvas = $("#spark");
  const panel = $("#perfPanel");
  if (!canvas || !panel || panel.hidden) return;

  const w = canvas.clientWidth || 288;
  const h = 58;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(128,128,128,0.16)";
  ctx.lineWidth = 1;
  [h * 0.33, h * 0.66].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  });

  const hist = perf.hist.slice(-48);
  if (hist.length < 2) return;
  const max = Math.max(24, ...hist) * 1.12;
  const x = (i) => (i / (hist.length - 1)) * w;
  const y = (v) => h - (v / max) * (h - 8) - 4;

  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#d8ff4f";

  ctx.beginPath();
  hist.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, accent + "38");
  grad.addColorStop(1, accent + "00");
  ctx.fillStyle = grad;
  ctx.fill();
}
