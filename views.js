/* heliox — page views */

import {
  $,
  esc,
  icon,
  faviconFor,
  hostOf,
  parseUrl,
  state,
  perf,
  activeWs,
  allTabs,
  SPEED_DIAL,
  WS_COLORS,
} from "./core.js";

/* markdown → safe reading html */

function safeHref(url) {
  return /^https?:\/\//i.test(url) ? url : null;
}

function inlineMd(text) {
  let h = esc(text);
  h = h.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, alt, src) => {
    const safe = safeHref(src);
    return safe ? `<img src="${safe}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer">` : "";
  });
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, label, url) => {
    const safe = safeHref(url);
    if (!safe) return label;
    return `<a href="${safe}" data-nav="${safe}" title="Open in reader — ⌘click for your browser">${label}</a>`;
  });
  h = h.replace(/`([^`]+)`/g, "<code>$1</code>");
  h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  h = h.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  return h;
}

export function renderMarkdown(md, opts = {}) {
  const showImages = opts.images !== false;
  const lines = String(md || "").replace(/\r/g, "").split("\n");
  const out = [];
  let para = [];
  let quote = [];
  let list = null;
  let inCode = false;
  let code = [];

  const flushP = () => {
    if (para.length) {
      out.push(`<p>${inlineMd(para.join(" "))}</p>`);
      para = [];
    }
  };
  const flushQ = () => {
    if (quote.length) {
      out.push(`<blockquote><p>${inlineMd(quote.join(" "))}</p></blockquote>`);
      quote = [];
    }
  };
  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (/^```/.test(line.trim())) {
      if (inCode) {
        out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
        code = [];
        inCode = false;
      } else {
        flushP();
        flushQ();
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(raw);
      continue;
    }
    if (!line.trim()) {
      flushP();
      flushQ();
      closeList();
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushP();
      closeList();
      quote.push(line.replace(/^>\s?/, ""));
      continue;
    }
    flushQ();

    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flushP();
      closeList();
      const level = Math.min(m[1].length + 1, 4);
      out.push(`<h${level}>${inlineMd(m[2])}</h${level}>`);
      continue;
    }
    if (/^(---+|___+|\*\*\*+)$/.test(line.trim())) {
      flushP();
      closeList();
      out.push("<hr>");
      continue;
    }
    if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) {
      flushP();
      if (list !== "ul") {
        closeList();
        out.push("<ul>");
        list = "ul";
      }
      out.push(`<li>${inlineMd(m[1])}</li>`);
      continue;
    }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flushP();
      if (list !== "ol") {
        closeList();
        out.push("<ol>");
        list = "ol";
      }
      out.push(`<li>${inlineMd(m[1])}</li>`);
      continue;
    }
    if (/^\s*!\[[^\]]*\]\([^)]+\)\s*$/.test(line)) {
      flushP();
      closeList();
      if (showImages) out.push(inlineMd(line.trim()));
      continue;
    }
    closeList();
    para.push(line.trim());
  }

  flushP();
  flushQ();
  closeList();
  if (inCode) out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
  return out.join("\n");
}

/* start */

export function viewStart() {
  const ws = activeWs();
  const others = ws.tabs.filter((t) => t.id !== state.activeTab).slice(0, 4);
  const recent = state.history
    .filter((h) => !h.url.startsWith("heliox://") && h.url !== state.history[0]?.url)
    .slice(0, 3);
  const date = new Date()
    .toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" })
    .replace(",", "")
    .toUpperCase();

  const dials = SPEED_DIAL.map(
    (d) => `<button class="dial" data-nav="${esc(d.url)}" title="${esc(d.name)}">
      ${faviconFor(d.url, 24)}
      <span class="dial-name">${esc(d.name)}</span>
      <span class="dial-host">${esc(hostOf(d.url))}</span>
    </button>`
  ).join("");

  let continueRows = "";
  if (others.length) {
    continueRows = others
      .map(
        (t) => `<button class="continue-row" data-tab="${t.id}" title="${esc(t.title)}">
          ${faviconFor(t.url, 16)}
          <span class="cr-body"><span class="cr-title">${esc(t.title)}</span><span class="cr-host">${esc(hostOf(t.url))}</span></span>
          <span class="cr-go">${icon("arrowRight", 13)}</span>
        </button>`
      )
      .join("");
  } else if (recent.length) {
    continueRows = recent
      .map(
        (h) => `<button class="continue-row" data-nav="${esc(h.url)}" title="${esc(h.title || hostOf(h.url))}">
          ${faviconFor(h.url, 16)}
          <span class="cr-body"><span class="cr-title">${esc(h.title || hostOf(h.url))}</span><span class="cr-host">${esc(hostOf(h.url))}</span></span>
          <span class="cr-go">${icon("arrowRight", 13)}</span>
        </button>`
      )
      .join("");
  } else {
    continueRows = `<div class="tab-empty">Tabs you open will show up here.</div>`;
  }

  return `<div class="start">
    <div class="start-top">
      <div class="left">
        <span class="mono-label">${esc(ws.name)} · ${ws.tabs.length} tabs</span>
        <span class="mono-label dim">${date}</span>
      </div>
      <div class="start-actions">
        <button class="btn ghost" data-act="toggle-split">${icon("split", 13)}<span>Split</span></button>
        <button class="btn ghost" data-act="focus-mode">${icon("focus", 13)}<span>Focus</span></button>
      </div>
    </div>

    <div class="start-search">
      ${icon("search", 17)}
      <input id="startSearch" placeholder="Search the web or enter an address" autocomplete="off" spellcheck="false" aria-label="Search or enter address">
      <kbd>↵</kbd>
    </div>

    <section class="sec">
      <div class="sec-head">
        <span class="mono-label">Speed dial</span>
        <span class="mono-label dim">8 sites</span>
      </div>
      <div class="dial-grid">${dials}</div>
    </section>

    <div class="start-cols">
      <section>
        <div class="sec-head"><span class="mono-label">Jump back in</span><span class="mono-label dim">${others.length ? "open tabs" : "history"}</span></div>
        <div class="continue">${continueRows}</div>
      </section>

      <section class="session">
        <div class="session-head"><span class="mono-label">Session</span><span class="live">Live</span></div>
        <div class="session-stat"><span class="ss-label">Tabs open</span><span class="ss-value">${allTabs().length}</span></div>
        <div class="session-stat"><span class="ss-label">Memory</span><span class="ss-value" id="startRam">${Math.round(perf.ram)} MB</span></div>
        <div class="session-stat"><span class="ss-label">Trackers blocked</span><span class="ss-value">${state.stats.blocked}</span></div>
        <div class="session-stat"><span class="ss-label">Data sent home</span><span class="ss-value">0 B</span></div>
        <div class="session-actions">
          <button class="btn wide" data-act="toggle-perf">${icon("gauge", 13)} Performance</button>
          <button class="btn" data-act="open-privacy" title="Privacy dashboard">${icon("shield", 13)}</button>
        </div>
      </section>
    </div>
  </div>`;
}

/* reader */

export function viewLoading(tab, opts = {}) {
  const p = parseUrl(tab.url);
  const note = opts.search ? `Searching · ${esc(opts.q || "")}` : `Fetching text · ${esc(hostOf(tab.url))}`;
  return `<div class="loading-page">
    <div class="load-note"><span class="spin"></span>${note}</div>
    <div class="skel-bar skel-title"></div>
    <div class="skel-bar skel-meta"></div>
    <div class="skel-bar skel-line"></div>
    <div class="skel-bar skel-line"></div>
    <div class="skel-bar skel-line"></div>
    <div class="skel-bar skel-line"></div>
    <div class="skel-bar skel-line"></div>
    <div class="skel-bar skel-line"></div>
  </div>`;
}

export function viewError(tab, title) {
  const url = tab.page?.url || tab.url;
  return `<div class="state">
    <span class="state-ico">${icon("info", 19)}</span>
    <h2>${esc(title || "Couldn't reach this page")}</h2>
    <p>The text version failed to load. The site may block readers, need a login, or be offline. You can try again or open it in your own browser.</p>
    <div class="row">
      <button class="btn" data-act="retry" data-tab="${tab.id}">Try again</button>
      <button class="btn ghost" data-act="open-external" data-url="${esc(url)}">Open original ${icon("external", 12)}</button>
    </div>
  </div>`;
}

export function viewReader(tab) {
  const page = tab.page;
  const host = hostOf(page.url);
  const words = String(page.content || "").trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 230));
  const body = renderMarkdown(page.content, { images: state.settings.images });

  return `<div class="reader">
    <div class="reader-bar">
      <span class="site">${faviconFor(page.url, 15)}<span>${esc(host)}</span></span>
      <span class="chip">Reader</span>
      <div class="reader-tools">
        <button class="icon-btn" data-act="reader-scale" data-dir="-1" title="Smaller text" aria-label="Smaller text">${icon("minus", 14)}</button>
        <button class="icon-btn" data-act="reader-scale" data-dir="1" title="Larger text" aria-label="Larger text">${icon("plus", 14)}</button>
        <span class="divider-v"></span>
        <button class="icon-btn" data-act="open-external" data-url="${esc(page.url)}" title="Open in your browser" aria-label="Open in your browser">${icon("external", 14)}</button>
      </div>
    </div>

    <h1>${esc(page.title || host)}</h1>
    <div class="reader-meta">
      <span>${esc(host)}</span><span class="sep"></span>
      <span>${mins} min read</span><span class="sep"></span>
      <span>${words.toLocaleString()} words</span>
      ${page.fallback ? `<span class="sep"></span><span>basic text</span>` : ""}
    </div>

    <div class="reader-body">${body || "<p>This page returned no readable text.</p>"}</div>

    <div class="reader-foot">
      <span>Text version. Some layout and media are left behind.</span>
      <button class="btn" data-act="open-external" data-url="${esc(page.url)}">Open original ${icon("external", 12)}</button>
    </div>
  </div>`;
}

/* search */

export function viewSearch(tab, parsed) {
  const q = parsed.params.get("q") || "";
  const page = tab.page && tab.page.kind === "search" && tab.page.q === q ? tab.page : null;

  if (!page || page.status === "loading") return viewLoading(tab, { search: true, q });
  if (page.status === "error") return viewError(tab, "Search is unavailable");

  const results = page.results || [];
  const external = `https://www.bing.com/search?q=${encodeURIComponent(q)}`;

  if (!results.length) {
    return `<div class="search-page">
      <div class="search-head">
        <div class="mono-label">Search</div>
        <h1>${esc(q)}</h1>
        <div class="search-sub"><span>No results came back.</span></div>
      </div>
      <div class="state" style="min-height:320px">
        <span class="state-ico">${icon("search", 19)}</span>
        <h2>Nothing found</h2>
        <p>The search service returned an empty page. Try different words, or finish the search outside heliox.</p>
        <div class="row">
          <button class="btn" data-act="open-external" data-url="${esc(external)}">Search on Bing ${icon("external", 12)}</button>
        </div>
      </div>
    </div>`;
  }

  return `<div class="search-page">
    <div class="search-head">
      <div class="mono-label">Search</div>
      <h1>${esc(q)}</h1>
      <div class="search-sub">
        <span>${results.length} results</span><span class="dot"></span>
        <span>Bing, stripped to text</span><span class="dot"></span>
        <button class="text-btn" data-act="open-external" data-url="${esc(external)}">Open on Bing ${icon("external", 11)}</button>
      </div>
    </div>
    <div class="results">
      ${results
        .map(
          (r) => `<button class="res" data-nav="${esc(r.url)}">
            ${faviconFor(r.url, 16)}
            <span>
              <span class="res-title">${esc(r.title)}</span>
              <span class="res-url">${esc(r.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</span>
              ${r.snippet ? `<span class="res-snip">${esc(r.snippet)}</span>` : ""}
            </span>
          </button>`
        )
        .join("")}
    </div>
  </div>`;
}

/* settings */

const sw = (key, on, label = "") =>
  `<button class="switch ${on ? "on" : ""}" data-toggle="${key}" role="switch" aria-checked="${on}" aria-label="${esc(label || key)}"><span></span></button>`;

const row = (title, desc, ctl) =>
  `<div class="set-row"><div><div class="set-title">${title}</div><div class="set-desc">${desc}</div></div><div class="set-ctl">${ctl}</div></div>`;

export function viewSettings() {
  const s = state.settings;
  const accents = [
    ["Acid", "#D8FF4F"],
    ["Mint", "#8FE3B4"],
    ["Ice", "#8CC8FF"],
    ["Ember", "#FF7A59"],
    ["Gold", "#F2C75C"],
    ["Paper", "#E8E4D8"],
  ];

  return `<div class="doc">
    <nav class="doc-nav" aria-label="Settings sections">
      <div class="mono-label">Settings</div>
      <button data-act="scroll" data-target="sec-appearance">Appearance</button>
      <button data-act="scroll" data-target="sec-privacy">Privacy</button>
      <button data-act="scroll" data-target="sec-reading">Reading</button>
      <button data-act="scroll" data-target="sec-tabs">Tabs</button>
      <button data-act="scroll" data-target="sec-about">About</button>
    </nav>
    <div class="doc-main">
      <h1>Settings</h1>
      <p class="doc-sub">The shell is yours. Everything here is saved to this browser only.</p>

      <section class="set-section" id="sec-appearance">
        <h2>Appearance</h2>
        ${row("Theme", "Dark is the default. Light is a warm paper, not a white flash.",
          `<div class="seg">
            <button class="${s.theme === "dark" ? "on" : ""}" data-theme-set="dark">Dark</button>
            <button class="${s.theme === "light" ? "on" : ""}" data-theme-set="light">Light</button>
          </div>`)}
        ${row("Accent", "One color, used for state. Not decoration.",
          `<div class="swatches">${accents
            .map(([name, hex]) => `<button class="swatch ${s.accent.toLowerCase() === hex.toLowerCase() ? "on" : ""}" style="background:${hex}" data-accent="${hex}" title="${name}" aria-label="${name}"></button>`)
            .join("")}</div>`)}
        ${row("Collapse sidebar", "A slim rail appears at the left edge to bring it back.",
          sw("sidebar", uiHidden(), "Collapse sidebar"))}
        ${row("Pulse", "A moving RGB hairline in the performance panel. GX, but quiet.",
          sw("pulse", s.pulse, "Pulse"))}
        ${row("Battery saver", "Stops idle animation in the chrome. Reading is unaffected.",
          sw("battery", s.battery, "Battery saver"))}
      </section>

      <section class="set-section" id="sec-privacy">
        <h2>Privacy</h2>
        ${row("Block trackers", "Counts and removes known tracking requests on text pages.",
          sw("block", s.blockTrackers, "Block trackers"))}
        ${row("Block fingerprinting", "Randomizes the surface details scripts use to identify you.",
          sw("fingerprint", s.blockFingerprint, "Block fingerprinting"))}
        ${row("Strip tracking parameters", "Removes utm_*, fbclid and friends before a page is fetched.",
          sw("strip", s.stripParams, "Strip tracking parameters"))}
        ${row("HTTPS only", "Upgrades typed http:// addresses before navigating.",
          sw("https", s.httpsOnly, "HTTPS only"))}
        ${row("Privacy dashboard", "See what this session has blocked.",
          `<button class="btn" data-act="open-privacy">Open</button>`)}
      </section>

      <section class="set-section" id="sec-reading">
        <h2>Reading</h2>
        ${row("Images in reader", "Turn off for a pure text page. Useful on slow connections.",
          sw("images", s.images, "Images in reader"))}
        ${row("Text size", "Applies to every reader page in this session.",
          `<div class="seg">
            <button data-act="reader-scale" data-dir="-1" aria-label="Smaller text">A−</button>
            <button data-act="reader-scale" data-dir="1" aria-label="Larger text">A+</button>
          </div>`)}
        ${row("How pages load", "External pages are fetched as readable text through a public reader service. Some sites will not load.",
          `<span class="mono" style="font-size:9px;color:var(--text-4)">TEXT-FIRST</span>`)}
      </section>

      <section class="set-section" id="sec-tabs">
        <h2>Tabs</h2>
        ${row("Restore tabs on reload", "Off starts a clean session every time the page loads.",
          sw("restore", s.restoreTabs, "Restore tabs on reload"))}
        ${row("Clear history", "Removes addresses from the jump-back list. Open tabs stay.",
          `<button class="btn danger" data-act="clear-history">Clear</button>`)}
        ${row("Sleep background tabs", "Frees the simulated memory held by tabs you are not using.",
          `<button class="btn" data-act="sleep-all">Sleep all</button>`)}
      </section>

      <section class="set-section" id="sec-about">
        <h2>About</h2>
        <div class="about-note">
          <strong>heliox 0.1</strong> — a browser interface study. Zen's calm, Helium's privacy posture, and GX's pulse,
          in one shell. This is a web app, not a native browser: pages open as text through a reader service, and the
          performance numbers are simulated. Nothing is installed on your machine.
        </div>
        <div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap">
          <button class="btn" data-act="open-shortcuts">${icon("keyboard", 13)} Keyboard shortcuts</button>
          <button class="btn" data-act="toggle-perf">${icon("gauge", 13)} Performance</button>
          <button class="btn danger" data-act="reset-data">${icon("trash", 13)} Reset demo data</button>
        </div>
      </section>
    </div>
  </div>`;
}

function uiHidden() {
  return !!document.querySelector("#frame")?.classList.contains("sidebar-hidden");
}

/* shortcuts */

export function viewShortcuts() {
  const group = (title, rows) => `<div class="kbd-group mono-label">${title}</div>
    <div class="kbd-table">${rows
      .map(
        ([name, keys]) => `<div class="kbd-row"><span class="name">${name}</span><span class="keys">${keys
          .map((k) => `<kbd>${k}</kbd>`)
          .join("")}</span></div>`
      )
      .join("")}</div>`;

  return `<div class="doc">
    <nav class="doc-nav" aria-label="Shortcuts sections">
      <div class="mono-label">Keyboard</div>
      <button data-act="open-settings">Settings</button>
      <button data-act="open-start">Start page</button>
    </nav>
    <div class="doc-main">
      <h1>Keyboard</h1>
      <p class="doc-sub">Browser-reserved keys are avoided on purpose, so these work inside the page.</p>
      ${group("Chrome", [
        ["Command palette", ["⌘", "K"]],
        ["Focus address bar", ["/"]],
        ["Search tabs", ["⌥", "F"]],
        ["Toggle sidebar", ["⌘", "B"]],
        ["Split view", ["⌥", "S"]],
        ["Performance panel", ["⌥", "P"]],
        ["Focus mode", ["⌥", "Z"]],
      ])}
      ${group("Tabs", [
        ["New tab", ["⌥", "T"]],
        ["Close tab", ["⌥", "W"]],
        ["Next tab", ["⌥", "]"]],
        ["Previous tab", ["⌥", "["]],
        ["Pin or unpin", ["⌥", "⇧", "P"]],
        ["Mute", ["⌥", "M"]],
        ["Reload", ["⌥", "R"]],
        ["Back", ["⌥", ","]],
        ["Forward", ["⌥", "."]],
      ])}
      ${group("Workspaces", [
        ["Personal", ["⌥", "1"]],
        ["Work", ["⌥", "2"]],
        ["Play", ["⌥", "3"]],
      ])}
      ${group("Overlays", [
        ["Close palette or menu", ["esc"]],
        ["Exit focus mode", ["esc"]],
      ])}
    </div>
  </div>`;
}

/* privacy dashboard */

export function viewPrivacy() {
  const s = state.settings;
  return `<div class="doc">
    <nav class="doc-nav" aria-label="Privacy sections">
      <div class="mono-label">Privacy</div>
      <button data-act="open-settings">Settings</button>
      <button data-act="open-start">Start page</button>
    </nav>
    <div class="doc-main">
      <h1>Privacy</h1>
      <p class="doc-sub">A browser should not need a policy page this long. Here is the short version.</p>

      <div class="stat-grid">
        <div class="stat-card"><div class="mono-label">Blocked</div><div class="n">${state.stats.blocked}</div><div class="l">trackers this session</div></div>
        <div class="stat-card"><div class="mono-label">Fingerprints</div><div class="n">${state.stats.fingerprint}</div><div class="l">attempts deflected</div></div>
        <div class="stat-card"><div class="mono-label">Telemetry</div><div class="n">0 B</div><div class="l">sent to heliox</div></div>
      </div>

      <section class="set-section" style="border-top:1px solid var(--line);padding-top:22px">
        <h2>Controls</h2>
        ${row("Trackers", "Request blocking is on by default and counted per page.", sw("block", s.blockTrackers, "Block trackers"))}
        ${row("Fingerprinting", "Canvas, fonts and timing noise where the shell can reach them.", sw("fingerprint", s.blockFingerprint, "Block fingerprinting"))}
        ${row("Tracking parameters", "Addresses are cleaned before they leave the bar.", sw("strip", s.stripParams, "Strip tracking parameters"))}
        ${row("HTTPS", "Typed addresses are upgraded when the site supports it.", sw("https", s.httpsOnly, "HTTPS only"))}
      </section>

      <div class="about-note">
        <strong>What this demo does not do.</strong> It does not run a network stack. Pages are fetched as text by a
        server-side reader, which means the reader service can see the address you asked for. No account, no profile,
        no analytics on this shell. That is the honest version.
      </div>
    </div>
  </div>`;
}

/* router */

export function pageHTML(tab) {
  const p = parseUrl(tab.url);
  if (p.internal) {
    if (p.path === "settings") return viewSettings();
    if (p.path === "shortcuts") return viewShortcuts();
    if (p.path === "privacy") return viewPrivacy();
    if (p.path === "search") return viewSearch(tab, p);
    return viewStart();
  }
  if (!tab.page || tab.page.url !== tab.url || tab.page.status === "loading") return viewLoading(tab);
  if (tab.page.status === "error") return viewError(tab);
  return viewReader(tab);
}
