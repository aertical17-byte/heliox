/* heliox — events, telemetry, boot */

import {
  $,
  $$,
  fillIcons,
  state,
  ui,
  perf,
  findTab,
  currentTab,
  activeWs,
  saveState,
  KEY,
  clamp,
} from "./core.js";
import {
  applyFrame,
  syncToggles,
  renderSidebar,
  renderToolbar,
  renderViewport,
  renderPerf,
  drawSpark,
  updateClock,
} from "./render.js";
import {
  paint,
  navigate,
  newTab,
  closeTab,
  activateTab,
  togglePin,
  toggleMute,
  sleepAll,
  toggleSidebar,
  togglePerf,
  toggleSplit,
  toggleFocus,
  toggleTheme,
  setAccent,
  toggleSetting,
  openPalette,
  closePalette,
  renderPalette,
  runPalette,
  focusOmni,
  renderSuggestions,
  hideSuggestions,
  runSuggestion,
  openTabMenu,
  doAction,
  toast,
  setWorkspace,
  createWorkspace,
  bookmark,
  reload,
  goBack,
  goForward,
  openExternal,
  closePopover,
} from "./actions.js";

const firstRun = !localStorage.getItem(KEY);

/* ---------- clicks ---------- */

document.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-nav]");
  if (nav) {
    e.preventDefault();
    if (e.metaKey || e.ctrlKey) {
      openExternal(nav.dataset.nav);
      return;
    }
    const pane = nav.closest("[data-pane-tab]");
    const found = findTab(pane ? pane.dataset.paneTab : state.activeTab);
    if (found) navigate(found.tab, nav.dataset.nav);
    return;
  }

  const close = e.target.closest("[data-close]");
  if (close) {
    e.preventDefault();
    e.stopPropagation();
    closeTab(close.dataset.close);
    return;
  }

  const themeBtn = e.target.closest("[data-theme-set]");
  if (themeBtn) {
    if (state.settings.theme !== themeBtn.dataset.themeSet) toggleTheme();
    return;
  }

  const accentBtn = e.target.closest("[data-accent]");
  if (accentBtn) {
    setAccent(accentBtn.dataset.accent);
    return;
  }

  const pal = e.target.closest("[data-pal-index]");
  if (pal) {
    runPalette(+pal.dataset.palIndex);
    return;
  }

  const sug = e.target.closest("[data-sug-index]");
  if (sug) {
    runSuggestion(+sug.dataset.sugIndex);
    return;
  }

  const tog = e.target.closest("[data-toggle]");
  if (tog) {
    toggleSetting(tog.dataset.toggle);
    return;
  }

  const act = e.target.closest("[data-act]");
  if (act) {
    e.preventDefault();
    doAction(act.dataset.act, act);
    return;
  }

  const tab = e.target.closest("[data-tab]");
  if (tab) {
    activateTab(tab.dataset.tab);
    return;
  }

  const pop = $("#popover");
  if (pop && !pop.hidden && !pop.contains(e.target)) closePopover();
});

$("#paletteScrim")?.addEventListener("click", () => closePalette());
$("#sidebarScrim")?.addEventListener("click", () => {
  if (!ui.sidebarHidden) toggleSidebar();
});

/* ---------- address bar ---------- */

const urlShell = $("#urlShell");
const urlInput = $("#urlInput");
const omni = $("#omnibox");

urlShell?.addEventListener("click", () => {
  if (!ui.editing) focusOmni();
});

urlInput?.addEventListener("focus", () => {
  if (!ui.editing) {
    ui.editing = true;
    omni?.classList.add("editing");
    urlInput.select();
  }
});

urlInput?.addEventListener("input", () => {
  ui.sugIndex = -1;
  renderSuggestions(urlInput.value);
});

urlInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (ui.sugIndex >= 0) runSuggestion(ui.sugIndex);
    else {
      const value = urlInput.value;
      ui.editing = false;
      omni?.classList.remove("editing");
      hideSuggestions();
      navigate(currentTab(), value);
    }
    return;
  }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!ui.sugItems.length) return;
    e.preventDefault();
    const dir = e.key === "ArrowDown" ? 1 : -1;
    ui.sugIndex = clamp(ui.sugIndex + dir, 0, ui.sugItems.length - 1);
    renderSuggestions(urlInput.value);
    return;
  }
  if (e.key === "Escape") {
    e.preventDefault();
    ui.editing = false;
    omni?.classList.remove("editing");
    hideSuggestions();
    urlInput.blur();
    renderToolbar();
  }
});

urlInput?.addEventListener("blur", () => {
  setTimeout(() => {
    if (document.activeElement === urlInput) return;
    ui.editing = false;
    omni?.classList.remove("editing");
    hideSuggestions();
    renderToolbar();
  }, 120);
});

$("#suggestions")?.addEventListener("mousedown", (e) => {
  const row = e.target.closest("[data-sug-index]");
  if (!row) return;
  e.preventDefault();
  runSuggestion(+row.dataset.sugIndex);
});

/* ---------- tab search ---------- */

const tabSearch = $("#tabSearch");
tabSearch?.addEventListener("input", () => {
  ui.tabQuery = tabSearch.value;
  renderSidebar();
});
tabSearch?.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    tabSearch.value = "";
    ui.tabQuery = "";
    renderSidebar();
    tabSearch.blur();
  }
  if (e.key === "Enter") {
    const q = tabSearch.value.trim().toLowerCase();
    if (!q) return;
    const match = activeWs().tabs.find((t) => !t.pinned && (t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)));
    if (match) activateTab(match.id);
  }
});

/* ---------- global keys ---------- */

function isTyping() {
  const el = document.activeElement;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

function nextTab(dir) {
  const ws = activeWs();
  const idx = ws.tabs.findIndex((t) => t.id === state.activeTab);
  if (idx < 0) return;
  const next = ws.tabs[(idx + dir + ws.tabs.length) % ws.tabs.length];
  if (next) activateTab(next.id);
}

document.addEventListener("keydown", (e) => {
  const target = e.target;

  if (e.key === "Enter" && target && target.id === "startSearch") {
    e.preventDefault();
    navigate(currentTab(), target.value);
    return;
  }
  if (e.key === "Enter" && target && target.id === "wsNew") {
    e.preventDefault();
    createWorkspace(target.value);
    return;
  }

  if (e.key === "Escape") {
    if (ui.palette) {
      e.preventDefault();
      closePalette();
      return;
    }
    const pop = $("#popover");
    if (pop && !pop.hidden) {
      e.preventDefault();
      closePopover();
      return;
    }
    if (ui.focus) {
      e.preventDefault();
      toggleFocus();
      return;
    }
    if (ui.editing) {
      ui.editing = false;
      $("#omnibox")?.classList.remove("editing");
      hideSuggestions();
      $("#urlInput")?.blur();
      renderToolbar();
      return;
    }
    if (ui.sugItems.length) hideSuggestions();
    return;
  }

  const mod = e.metaKey || e.ctrlKey;

  if (mod && e.code === "KeyK") {
    e.preventDefault();
    openPalette();
    return;
  }
  if (mod && e.code === "KeyB") {
    e.preventDefault();
    toggleSidebar();
    return;
  }

  if (e.altKey && !e.metaKey && !e.ctrlKey) {
    const code = e.code;
    if (code === "KeyT") {
      e.preventDefault();
      newTab();
      return;
    }
    if (code === "KeyW") {
      e.preventDefault();
      closeTab(state.activeTab);
      return;
    }
    if (code === "KeyR") {
      e.preventDefault();
      reload();
      return;
    }
    if (code === "KeyS") {
      e.preventDefault();
      toggleSplit();
      return;
    }
    if (code === "KeyP") {
      e.preventDefault();
      if (e.shiftKey) togglePin(state.activeTab);
      else togglePerf();
      return;
    }
    if (code === "KeyZ") {
      e.preventDefault();
      toggleFocus();
      return;
    }
    if (code === "KeyF") {
      e.preventDefault();
      $("#tabSearch")?.focus();
      $("#tabSearch")?.select();
      return;
    }
    if (code === "KeyD") {
      e.preventDefault();
      bookmark();
      return;
    }
    if (code === "KeyM") {
      e.preventDefault();
      toggleMute(state.activeTab);
      return;
    }
    if (code === "BracketRight") {
      e.preventDefault();
      nextTab(1);
      return;
    }
    if (code === "BracketLeft") {
      e.preventDefault();
      nextTab(-1);
      return;
    }
    if (code === "Comma") {
      e.preventDefault();
      goBack();
      return;
    }
    if (code === "Period") {
      e.preventDefault();
      goForward();
      return;
    }
    if (code === "Digit1" || code === "Digit2" || code === "Digit3") {
      const i = +code.slice(5) - 1;
      if (state.workspaces[i]) {
        e.preventDefault();
        setWorkspace(state.workspaces[i].id);
      }
      return;
    }
  }

  if (e.key === "/" && !isTyping() && !ui.palette) {
    e.preventDefault();
    focusOmni();
  }
});

/* ---------- palette ---------- */

$("#paletteInput")?.addEventListener("input", () => {
  ui.paletteIndex = 0;
  renderPalette();
});

$("#paletteInput")?.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    e.stopPropagation();
    ui.paletteIndex++;
    renderPalette();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    e.stopPropagation();
    ui.paletteIndex = Math.max(0, ui.paletteIndex - 1);
    renderPalette();
  } else if (e.key === "Enter") {
    e.preventDefault();
    e.stopPropagation();
    runPalette(ui.paletteIndex);
  } else if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closePalette();
  }
});

/* ---------- perf limiters ---------- */

document.addEventListener("input", (e) => {
  const range = e.target.closest("input[data-lim]");
  if (!range) return;
  const key = range.dataset.lim;
  state.settings.limiter[key] = +range.value;
  const label = { cpu: "limCpu", ram: "limRam", net: "limNet" }[key];
  const unit = { cpu: "%", ram: "G", net: "" }[key];
  const el = document.getElementById(label);
  if (el) el.textContent = `${range.value}${unit}`;
  const l = state.settings.limiter;
  const st = document.getElementById("limitState");
  if (st) st.textContent = l.cpu < 100 || l.ram < 16 || l.net < 100 ? "on" : "off";
  saveState();
});

/* ---------- split drag ---------- */

document.addEventListener("pointerdown", (e) => {
  const divider = e.target.closest("#divider");
  if (!divider) return;
  const vp = $("#viewport");
  if (!vp) return;
  const rect = vp.getBoundingClientRect();
  divider.classList.add("dragging");
  document.body.style.userSelect = "none";

  const move = (ev) => {
    const ratio = clamp((ev.clientX - rect.left) / rect.width, 0.28, 0.72);
    state.split.ratio = ratio;
    vp.style.gridTemplateColumns = `${ratio}fr 5px ${1 - ratio}fr`;
  };
  const up = () => {
    divider.classList.remove("dragging");
    document.body.style.userSelect = "";
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    saveState();
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
});

/* ---------- tab drag ---------- */

let dragId = null;
const tablist = $("#tablist");

tablist?.addEventListener("dragstart", (e) => {
  const row = e.target.closest(".tab");
  if (!row) return;
  dragId = row.dataset.tab;
  row.classList.add("dragging");
  try {
    e.dataTransfer.setData("text/plain", dragId);
    e.dataTransfer.effectAllowed = "move";
  } catch {
    /* ignore */
  }
});

tablist?.addEventListener("dragend", () => {
  dragId = null;
  $$(".tab").forEach((r) => r.classList.remove("dragging", "drag-over"));
});

tablist?.addEventListener("dragover", (e) => {
  if (!dragId) return;
  e.preventDefault();
  const row = e.target.closest(".tab");
  $$(".tab.drag-over").forEach((r) => r.classList.remove("drag-over"));
  if (row && row.dataset.tab !== dragId) row.classList.add("drag-over");
});

tablist?.addEventListener("drop", (e) => {
  if (!dragId) return;
  e.preventDefault();
  const row = e.target.closest(".tab");
  if (!row) return;
  const ws = activeWs();
  const from = ws.tabs.findIndex((t) => t.id === dragId);
  const to = ws.tabs.findIndex((t) => t.id === row.dataset.tab);
  if (from > -1 && to > -1) {
    const [moved] = ws.tabs.splice(from, 1);
    ws.tabs.splice(to, 0, moved);
    saveState();
    renderSidebar();
  }
  dragId = null;
});

/* ---------- tab context menu ---------- */

document.addEventListener("contextmenu", (e) => {
  const row = e.target.closest(".tab, .pin-tab");
  if (!row) return;
  e.preventDefault();
  openTabMenu(row.dataset.tab, e.clientX, e.clientY);
});

/* ---------- telemetry ---------- */

function tickPerf() {
  const tabs = activeWs().tabs;
  const awake = tabs.filter((t) => !t.sleeping);
  const loading = tabs.some((t) => t.loading);
  const l = state.settings.limiter;

  let cpu = 5 + awake.length * 1.5 + Math.random() * 6 + (loading ? 9 : 0);
  let ram = 290 + awake.length * 34 + Math.random() * 22;
  let net = Math.random() * 2.4 + (loading ? 2.2 : 0);

  cpu = Math.min(cpu, l.cpu);
  ram = Math.min(ram, l.ram * 1024 * 0.9);
  net = Math.min(net, l.net / 14);

  perf.cpu += (cpu - perf.cpu) * 0.32;
  perf.ram += (ram - perf.ram) * 0.32;
  perf.net += (net - perf.net) * 0.32;

  perf.hist.push(perf.cpu);
  if (perf.hist.length > 60) perf.hist.shift();

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  const setBar = (id, pct) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${clamp(pct, 1, 100)}%`;
  };

  setText("mCpu", String(Math.round(perf.cpu)));
  setText("mRam", String(Math.round(perf.ram)));
  setText("mNet", perf.net.toFixed(1));
  setText("sparkNow", `${Math.round(perf.cpu)}%`);
  setText("chipCpu", `${Math.round(perf.cpu)}%`);
  setText("chipRam", `${Math.round(perf.ram)} MB`);
  setText("startRam", `${Math.round(perf.ram)} MB`);

  setBar("bCpu", perf.cpu);
  setBar("bRam", (perf.ram / (l.ram * 1024)) * 100);
  setBar("bNet", (perf.net / 8) * 100);

  if (ui.perfOpen) drawSpark();
}

/* ---------- boot ---------- */

function boot() {
  fillIcons();
  applyFrame();
  paint();
  saveState();
  syncToggles();
  updateClock();
  tickPerf();

  setInterval(tickPerf, 1000);
  setInterval(updateClock, 15000);

  window.addEventListener("resize", () => applyFrame());

  window.addEventListener("offline", () => toast("You are offline"));
  window.addEventListener("online", () => toast("Back online"));

  if (firstRun) {
    setTimeout(() => toast("A browser study — ⌘K opens everything"), 700);
  }
}

boot();
