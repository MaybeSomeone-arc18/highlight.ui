/**
 * Sticky Highlights - Rewritten Content Script
 * Goals:
 * - Robust, minimal, and reliable highlighting
 * - Inline ink overlays (SVG) anchored to each highlight, not full-screen
 * - Clean keyboard/mouse UX: H to highlight, click highlight to focus
 */

(() => {
  if (window.__StickyHighlightsV2) return;
  window.__StickyHighlightsV2 = true;

  const HIGHLIGHT_CLASS = 'sticky-highlight';
  const HIGHLIGHT_DATA_ID = 'data-highlight-id';
  const HOVER_CLASS = 'sticky-hover';

  // Settings (persisted)
  const DEFAULTS = { color: 'yellow', mode: true, scope: 'domain' };

  function getScopeKey(url, scope) {
    try {
      return scope === 'domain' ? new URL(url).hostname : url;
    } catch {
      return url;
    }
  }

  async function getSettings() {
    const r = await chrome.storage.local.get('sticky_settings');
    return { ...DEFAULTS, ...(r.sticky_settings || {}) };
  }

  async function setSettings(next) {
    const merged = { ...(await getSettings()), ...next };
    await chrome.storage.local.set({ sticky_settings: merged });
    return merged;
  }

  async function readHighlights(scopeKey) {
    const key = `sticky_highlights_${scopeKey}`;
    const r = await chrome.storage.local.get(key);
    return r[key] || [];
  }

  async function writeHighlights(scopeKey, items) {
    const key = `sticky_highlights_${scopeKey}`;
    await chrome.storage.local.set({ [key]: items });
  }

  function uid() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }

  // Anchor helpers (compact): cssPath + textQuote
  function cssPathFor(el) {
    if (!el || el === document.body) return 'body';
    const path = [];
    let cur = el;
    while (cur && cur !== document.body) {
      let s = cur.tagName.toLowerCase();
      if (cur.id) { path.unshift(`${s}#${cur.id}`); break; }
      const cls = (cur.className || '').toString().split(' ').filter(Boolean);
      if (cls.length) s += `.${cls.join('.')}`;
      const sib = Array.from(cur.parentNode?.children || []).filter(c => c.tagName === cur.tagName);
      if (sib.length > 1) s += `:nth-child(${sib.indexOf(cur) + 1})`;
      path.unshift(s);
      cur = cur.parentNode;
    }
    return path.join(' > ');
  }

  function textQuoteFor(range, pad = 20) {
    const exact = range.toString();
    const sc = range.startContainer, ec = range.endContainer;
    const sp = sc.nodeType === 3 ? sc.textContent.slice(Math.max(0, range.startOffset - pad), range.startOffset) : '';
    const ss = ec.nodeType === 3 ? ec.textContent.slice(range.endOffset, range.endOffset + pad) : '';
    return { prefix: sp, exact, suffix: ss };
  }

  function findByTextQuote(root, tq) {
    if (!tq?.exact) return null;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(tq.exact);
      if (i >= 0) {
        const before = n.textContent.slice(Math.max(0, i - tq.prefix.length), i);
        const after = n.textContent.slice(i + tq.exact.length, i + tq.exact.length + tq.suffix.length);
        if (before.endsWith(tq.prefix) && after.startsWith(tq.suffix)) {
          const r = document.createRange();
          r.setStart(n, i); r.setEnd(n, i + tq.exact.length); return r;
        }
      }
    }
    return null;
  }

  function serializeRange(range) {
    if (!range || range.collapsed) return null;
    const startEl = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
    const endEl = range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer;
    const multi = startEl !== endEl;
    return {
      cssPath: cssPathFor(startEl),
      endCssPath: multi ? cssPathFor(endEl) : undefined,
      textQuote: textQuoteFor(range),
      multi
    };
  }

  function deserializeRange(anchor) {
    const start = document.querySelector(anchor.cssPath) || document.body;
    if (!start) return null;
    if (!anchor.multi) {
      const byQuote = findByTextQuote(start, anchor.textQuote);
      return byQuote;
    }
    const end = document.querySelector(anchor.endCssPath) || document.body;
    const container = document.commonAncestorContainer ? document : document;
    const byQuote = findByTextQuote(container.body || document.body, anchor.textQuote);
    return byQuote;
  }

  // Rendering
  function createHighlightSpan(color, id) {
    const span = document.createElement('span');
    span.className = `${HIGHLIGHT_CLASS} ${color}`;
    span.setAttribute(HIGHLIGHT_DATA_ID, id);
    span.style.position = 'relative';
    return span;
  }

  // Inline SVG ink anchored inside the span
  function attachInk(span) {
    if (span.querySelector('svg.sticky-ink')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('sticky-ink');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.style.left = '0';
    svg.style.top = '100%';
    svg.style.overflow = 'visible';
    svg.style.pointerEvents = 'none';
    span.appendChild(svg);
  }

  function addUnderstroke(span, color) {
    attachInk(span);
    const svg = span.querySelector('svg.sticky-ink');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const w = span.offsetWidth; const y = 2; const h = 6;
    const d = `M0 ${y} L${w} ${y}`;
    path.setAttribute('d', d);
    path.setAttribute('stroke', color === 'yellow' ? '#eab308' : color === 'green' ? '#22c55e' : '#ec4899');
    path.setAttribute('stroke-width', h);
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('fill', 'none');
    svg.appendChild(path);
  }

  function clearInk(span) {
    const svg = span.querySelector('svg.sticky-ink');
    if (svg) svg.innerHTML = '';
  }

  function wrapRange(range, color) {
    const id = uid();
    const span = createHighlightSpan(color, id);
    range.surroundContents(span);
    // Understroke
    addUnderstroke(span, color);
    // Pulse
    span.classList.add('sticky-flash');
    setTimeout(() => span.classList.remove('sticky-flash'), 1200);
    span.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return { id, span };
  }

  function reapplyOne(h) {
    const r = deserializeRange(h.anchor);
    if (!r) return false;
    try {
      const { span } = wrapRange(r, h.color);
      span.setAttribute(HIGHLIGHT_DATA_ID, h.id);
      return true;
    } catch { return false; }
  }

  function unwrapSpan(span) {
    const p = span.parentNode;
    while (span.firstChild) p.insertBefore(span.firstChild, span);
    p.removeChild(span);
  }

  function getAllSpans() {
    return Array.from(document.querySelectorAll(`.${HIGHLIGHT_CLASS}`));
  }

  async function init() {
    const settings = await getSettings();
    const scopeKey = getScopeKey(location.href, settings.scope);
    const saved = await readHighlights(scopeKey);
    // Clean slate
    getAllSpans().forEach(unwrapSpan);
    // Reapply
    for (const h of saved) reapplyOne(h);
    // Second pass for dynamic DOM
    setTimeout(() => { saved.forEach(reapplyOne); }, 800);

    // Keyboard
    document.addEventListener('keydown', async (e) => {
      // Toggle mode
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        const next = await setSettings({ mode: !settings.mode });
        Object.assign(settings, next);
        return;
      }
      if (e.key.toLowerCase() !== 'h' || !settings.mode) return;
      const active = document.activeElement;
      if (active && (active.isContentEditable || /^(input|textarea|select)$/i.test(active.tagName))) return;
      const sel = getSelection();
      if (!sel || sel.isCollapsed) return;
      e.preventDefault();
      const range = sel.getRangeAt(0);
      const anchor = serializeRange(range);
      if (!anchor) return;
      try {
        const { id } = wrapRange(range, settings.color);
        const items = await readHighlights(scopeKey);
        items.push({ id, color: settings.color, anchor, text: anchor.textQuote?.exact || '' });
        await writeHighlights(scopeKey, items);
      } catch {}
      sel.removeAllRanges();
    }, { passive: false });

    // Click to focus/hover UX
    document.addEventListener('mouseover', (e) => {
      const span = e.target.closest?.(`.${HIGHLIGHT_CLASS}`);
      if (!span) return;
      span.classList.add(HOVER_CLASS);
    });
    document.addEventListener('mouseout', (e) => {
      const span = e.target.closest?.(`.${HIGHLIGHT_CLASS}`);
      if (!span) return;
      span.classList.remove(HOVER_CLASS);
    });

    // Listen to storage updates from popup
    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== 'local') return;
      if (changes.sticky_settings) {
        Object.assign(settings, { ...DEFAULTS, ...(changes.sticky_settings.newValue || {}) });
      }
      const k = `sticky_highlights_${scopeKey}`;
      if (changes[k]) {
        // Re-render from storage
        getAllSpans().forEach(unwrapSpan);
        const items = changes[k].newValue || [];
        items.forEach(reapplyOne);
      }
    });

    // Expose minimal API for popup
    window.stickyHighlights = {
      clearAllHighlights: async () => {
        const cfg = await getSettings();
        const key = getScopeKey(location.href, cfg.scope);
        await writeHighlights(key, []);
        getAllSpans().forEach(unwrapSpan);
      },
      removeHighlight: async (id) => {
        const cfg = await getSettings();
        const key = getScopeKey(location.href, cfg.scope);
        const items = await readHighlights(key);
        const next = items.filter(h => h.id !== id);
        await writeHighlights(key, next);
        const el = document.querySelector(`[data-highlight-id="${id}"]`);
        if (el) unwrapSpan(el);
      },
      getHighlights: async () => {
        const cfg = await getSettings();
        const key = getScopeKey(location.href, cfg.scope);
        return await readHighlights(key);
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

