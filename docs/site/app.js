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
      searchCount.textContent = q ? `${visible} ${visible === 1 ? "match" : "matches"}` : "";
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
      { x: 14, label: "Memory palace", sub: "Timed replay" },
      { x: 224, label: "Rust/WASM Core", sub: "Move evaluation" },
      { x: 434, label: "Node.js Verifier", sub: "Account checks" },
      { x: 644, label: "SQLite WAL Store", sub: "Account records" },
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

  // Read one world’s ordered room names from the catalog printed below the guide.
  const roomSlot = document.getElementById("room-chart-slot");
  const world = document.querySelector("#places details");
  if (roomSlot && world) {
    const rooms = new Map();
    world.querySelectorAll("tbody tr").forEach((row) => {
      const name = row.children[1].textContent;
      rooms.set(name, (rooms.get(name) || 0) + 1);
    });
    const svg = svgNode("svg", {
      viewBox: "0 0 560 115", width: "100%", role: "img",
      "aria-label": "Courtyard, Library, Workshop and Tower each have two rows of three figures.",
    });
    svg.appendChild(svgNode("title", undefined, "Room keys and figure positions"));
    Array.from(rooms).forEach(([name, count], room) => {
      const x = 70 + room * 140;
      svg.appendChild(svgNode("text", {
        x, y: 20, "text-anchor": "middle", "font-size": 15, fill: "currentColor",
      }, `${"ASDF"[room]} · ${name}`));
      for (let i = 0; i < count; i += 1) {
        svg.appendChild(svgNode("circle", {
          cx: x + ((i % 3) - 1) * 32, cy: 50 + Math.floor(i / 3) * 33,
          r: 11, fill: "var(--accent)", class: "bar-grow",
        }));
      }
    });
    roomSlot.replaceChildren(svg);
  }

  // 3. Interactive Exponential Backoff Curve Chart
  const lockoutSlot = document.getElementById("lockout-chart-slot");
  const policies = {
    enterprise: { grace: 3, base: 2000, mult: 2, cap: 86400000, label: "Enterprise Standard (cap 24h, reset 24h)" },
    strict: { grace: 2, base: 5000, mult: 3, cap: 86400000, label: "High Assurance (cap 24h, reset 48h)" },
    interactive: { grace: 2, base: 2000, mult: 2, cap: 32000, label: "Interactive Demo Window (cap 32s, reset 20s)" },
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
    const summary = document.getElementById("policy-summary");
    if (summary) {
      summary.textContent = `${p.label}: no delay for the first ${p.grace} failures. ` +
        `The next delay is ${fmtDelay(p.base)}. Each further failure multiplies it by ${p.mult} up to the cap.`;
    }
    const maxLog = Math.log10(p.cap);
    for (let f = 1; f <= 12; f += 1) {
      const ms = calcDelay(p, f);
      const ratio = ms === 0 ? 0 : Math.min(1, Math.log10(ms) / maxLog);
      const h = ms === 0 ? 0 : Math.round(ratio * 130);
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
