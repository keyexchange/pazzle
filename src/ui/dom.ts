/**
 * Safe DOM element builders using createElement, createElementNS, textContent,
 * and replaceChildren. Zero unsafe HTML sinks anywhere in the frontend.
 */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | boolean | undefined>,
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === false) {
        continue;
      }
      if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, v);
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) {
      continue;
    }
    if (typeof child === "string") {
      node.appendChild(document.createTextNode(child));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function svgEl(
  tag: string,
  attrs?: Record<string, string>,
  ...children: Array<Node | string>
): SVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
  }
  for (const child of children) {
    if (typeof child === "string") {
      node.appendChild(document.createTextNode(child));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

export function clearChildren(parent: Element): void {
  parent.replaceChildren();
}

export function formatDurationMs(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 60_000) {
    return `${(clamped / 1000).toFixed(1)}s`;
  }
  if (clamped < 3_600_000) {
    const mins = Math.floor(clamped / 60_000);
    const secs = Math.floor((clamped % 60_000) / 1000);
    return `${mins}m ${secs}s`;
  }
  const hrs = Math.floor(clamped / 3_600_000);
  const mins = Math.floor((clamped % 3_600_000) / 60_000);
  return `${hrs}h ${mins}m`;
}

export function formatScientificLog10(log10Value: number): string {
  if (!Number.isFinite(log10Value)) {
    return "0";
  }
  const exp = Math.floor(log10Value);
  const mantissa = Math.pow(10, log10Value - exp);
  return `${mantissa.toFixed(2)} x 10^${exp}`;
}
