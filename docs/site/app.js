"use strict";

(function initPazzleDocs() {
  function svgNode(tag, attrs, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  // Theme initialization & toggle
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const prefersDark =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  let currentTheme = prefersDark ? "dark" : "light";

  function applyTheme(next) {
    currentTheme = next;
    root.setAttribute("data-theme", next);
    if (themeBtn) {
      themeBtn.textContent = next === "dark" ? "Light mode" : "Dark mode";
    }
  }
  applyTheme(currentTheme);

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      applyTheme(currentTheme === "dark" ? "light" : "dark");
    });
  }

  // Expand all / Collapse all
  const panels = Array.from(document.querySelectorAll("details.doc-panel"));
  const expandAllBtn = document.getElementById("expand-all");
  const collapseAllBtn = document.getElementById("collapse-all");

  if (expandAllBtn) {
    expandAllBtn.addEventListener("click", () => {
      panels.forEach((p) => {
        p.open = true;
      });
    });
  }
  if (collapseAllBtn) {
    collapseAllBtn.addEventListener("click", () => {
      panels.forEach((p) => {
        p.open = false;
      });
    });
  }

  // Instant search with '/' shortcut
  const searchInput = document.getElementById("doc-search");
  const searchCount = document.getElementById("search-count");
  const searchClear = document.getElementById("search-clear");
  const searchEmpty = document.getElementById("search-empty");
  const searchableItems = Array.from(document.querySelectorAll("[data-searchable='true']"));

  function runSearch() {
    if (!searchInput) return;
    const q = searchInput.value.trim().toLowerCase();
    let visible = 0;
    searchableItems.forEach((item) => {
      const hay = (item.textContent || "").toLowerCase();
      const matched = !q || hay.includes(q);
      item.hidden = !matched;
      if (matched) {
        visible += 1;
        if (q && item.tagName === "DETAILS") {
          item.open = true;
        }
      }
    });
    if (searchCount) {
      searchCount.textContent = q ? `${visible} match(es)` : "";
    }
    if (searchClear) {
      searchClear.hidden = !q;
    }
    if (searchEmpty) {
      searchEmpty.hidden = visible > 0;
    }
  }

  if (searchInput) {
    searchInput.addEventListener("input", runSearch);
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInput) {
        searchInput.value = "";
        runSearch();
        searchInput.blur();
      }
    });
  }
  if (searchClear && searchInput) {
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      runSearch();
      searchInput.focus();
    });
  }

  // 1. Animated Architecture Data-Flow SVG Diagram
  const archSlot = document.getElementById("arch-diagram-slot");
  if (archSlot) {
    const svg = svgNode("svg", {
      viewBox: "0 0 860 155",
      width: "100%",
      role: "img",
      "aria-label": "Pazzle end-to-end authentication architecture diagram",
    });
    svg.appendChild(svgNode("title", undefined, "Pazzle Browser, WASM Core, Node Verifier, and SQLite Architecture"));

    const boxes = [
      { x: 14, label: "3D WebGL2 SPA", sub: "6 worlds · 24 nodes" },
      { x: 224, label: "Rust/WASM Core", sub: "Canonical + Entropy" },
      { x: 434, label: "Node.js Verifier", sub: "CSRF + Argon2id" },
      { x: 644, label: "SQLite WAL Store", sub: "Salted + AES-GCM" },
    ];
    boxes.forEach((b, idx) => {
      svg.appendChild(
        svgNode("rect", {
          x: b.x,
          y: 34,
          width: 180,
          height: 82,
          rx: 12,
          fill: "var(--bg-surface)",
          stroke: "var(--accent)",
          "stroke-width": 2,
        }),
      );
      svg.appendChild(
        svgNode(
          "text",
          { x: b.x + 90, y: 68, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: "currentColor" },
          b.label,
        ),
      );
      svg.appendChild(
        svgNode(
          "text",
          { x: b.x + 90, y: 92, "text-anchor": "middle", "font-size": 12, fill: "var(--text-secondary)" },
          b.sub,
        ),
      );
      if (idx < boxes.length - 1) {
        svg.appendChild(
          svgNode("line", {
            x1: b.x + 184,
            y1: 75,
            x2: b.x + 206,
            y2: 75,
            stroke: "var(--accent)",
            "stroke-width": 2.5,
            class: "flow-dash",
          }),
        );
      }
    });
    archSlot.replaceChildren(svg);
  }

  // 2. Verified Entropy Growth Chart (6 to 16 moves, exact pazzle_core.wasm values)
  const entropySlot = document.getElementById("entropy-chart-slot");
  if (entropySlot) {
    const data = [
      { moves: 6, base: 75.6, cadence: 83.53 },
      { moves: 7, base: 87.77, cadence: 97.28 },
      { moves: 8, base: 99.94, cadence: 111.04 },
      { moves: 9, base: 112.11, cadence: 124.79 },
      { moves: 10, base: 124.28, cadence: 138.55 },
      { moves: 12, base: 148.62, cadence: 166.06 },
      { moves: 16, base: 197.3, cadence: 221.08 },
    ];
    const svg = svgNode("svg", {
      viewBox: "0 0 760 220",
      width: "100%",
      role: "img",
      "aria-label": "Combinatorial entropy bits by sequence move length",
    });
    svg.appendChild(svgNode("title", undefined, "Verified Combinatorial Entropy (Bits) for 6 to 16 Moves"));

    data.forEach((d, idx) => {
      const gx = 32 + idx * 102;
      const hBase = Math.round((d.base / 230) * 145);
      const hCad = Math.round((d.cadence / 230) * 145);

      svg.appendChild(
        svgNode("rect", {
          x: gx,
          y: 175 - hBase,
          width: 32,
          height: hBase,
          rx: 5,
          fill: "var(--accent)",
          class: "bar-grow",
        }),
      );
      svg.appendChild(
        svgNode("rect", {
          x: gx + 36,
          y: 175 - hCad,
          width: 32,
          height: hCad,
          rx: 5,
          fill: "var(--ok)",
          class: "bar-grow",
        }),
      );
      svg.appendChild(
        svgNode(
          "text",
          { x: gx + 16, y: 168 - hBase, "text-anchor": "middle", "font-size": 10, fill: "currentColor" },
          d.base.toFixed(0),
        ),
      );
      svg.appendChild(
        svgNode(
          "text",
          { x: gx + 52, y: 168 - hCad, "text-anchor": "middle", "font-size": 10, fill: "currentColor" },
          d.cadence.toFixed(0),
        ),
      );
      svg.appendChild(
        svgNode(
          "text",
          { x: gx + 34, y: 196, "text-anchor": "middle", "font-size": 11, "font-weight": 600, fill: "currentColor" },
          `${d.moves} moves`,
        ),
      );
    });
    svg.appendChild(
      svgNode(
        "text",
        { x: 32, y: 214, "font-size": 11, fill: "var(--text-secondary)" },
        "Blue: Spatial+Verb+Vantage+Harmonic bits | Green: + 3-tier Cadence bits (verified via pazzle_core.wasm)",
      ),
    );
    entropySlot.replaceChildren(svg);
  }

  // 3. Interactive Exponential Backoff Curve Chart
  const lockoutSlot = document.getElementById("lockout-chart-slot");
  const policies = {
    enterprise: { grace: 3, base: 2000, mult: 2, cap: 86400000, label: "Enterprise Standard (cap 24h, reset 24h)" },
    strict: { grace: 2, base: 5000, mult: 3, cap: 86400000, label: "High Assurance (cap 24h, reset 48h)" },
    interactive: { grace: 2, base: 2000, mult: 2, cap: 32000, label: "Interactive Demo (cap 32s, reset 20s)" },
  };

  function calcDelay(p, f) {
    if (f <= p.grace) return 0;
    let d = p.base;
    for (let i = 0; i < f - p.grace - 1; i += 1) {
      d = Math.min(p.cap, d * p.mult);
    }
    return Math.min(p.cap, d);
  }

  function fmtDelay(ms) {
    if (ms === 0) return "0s";
    if (ms < 60000) return `${Math.round(ms / 1000)}s`;
    if (ms < 3600000) return `${Math.round(ms / 60000)}m`;
    return `${(ms / 3600000).toFixed(0)}h`;
  }

  function renderLockoutChart(policyKey) {
    if (!lockoutSlot) return;
    const p = policies[policyKey] || policies.enterprise;
    const svg = svgNode("svg", {
      viewBox: "0 0 760 205",
      width: "100%",
      role: "img",
      "aria-label": `Exponential backoff delay curve for ${p.label}`,
    });
    svg.appendChild(svgNode("title", undefined, `Lockout Delay Schedule — ${p.label}`));
    const maxLog = Math.log10(p.cap);
    for (let f = 1; f <= 12; f += 1) {
      const ms = calcDelay(p, f);
      const ratio = ms === 0 ? 0.05 : Math.min(1, Math.log10(ms) / maxLog);
      const h = Math.max(8, Math.round(ratio * 130));
      const x = 22 + (f - 1) * 60;
      const y = 160 - h;
      svg.appendChild(
        svgNode("rect", {
          x,
          y,
          width: 40,
          height: h,
          rx: 6,
          fill: ms === 0 ? "var(--ok)" : ms >= p.cap ? "var(--err)" : "var(--accent)",
          class: "bar-grow",
        }),
      );
      svg.appendChild(
        svgNode("text", { x: x + 20, y: y - 6, "text-anchor": "middle", "font-size": 10, fill: "currentColor" }, fmtDelay(ms)),
      );
      svg.appendChild(
        svgNode("text", { x: x + 20, y: 178, "text-anchor": "middle", "font-size": 11, fill: "currentColor" }, `Fail #${f}`),
      );
    }
    svg.appendChild(
      svgNode("text", { x: 22, y: 198, "font-size": 11, fill: "var(--text-secondary)" }, p.label),
    );
    lockoutSlot.replaceChildren(svg);
  }

  renderLockoutChart("enterprise");
  const policyBtns = Array.from(document.querySelectorAll("[data-policy]"));
  policyBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-policy") || "enterprise";
      policyBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      renderLockoutChart(key);
    });
  });
})();
