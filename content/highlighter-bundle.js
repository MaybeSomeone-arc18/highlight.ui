/**
 * Sticky Highlights - Bundled Content Script
 * Complete implementation with all dependencies included
 */

// Prevent duplicate injection on the same page
if (window.__StickyHighlightsInjected) {
  // Already injected; skip initializing again
} else {
  window.__StickyHighlightsInjected = true;

// ============================================================================
// ANCHOR LIBRARY FUNCTIONS
// ============================================================================

/**
 * Generate a unique CSS selector for an element
 * @param {Element} element - DOM element
 * @returns {string} CSS selector
 */
function generateCssPath(element) {
  if (!element || element === document.body) {
    return 'body';
  }

  const path = [];
  let current = element;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();
    
    // Add ID if available
    if (current.id) {
      selector += `#${current.id}`;
      path.unshift(selector);
      break; // ID should be unique, so we can stop here
    }
    
    // Add class if available
    if (current.className && typeof current.className === 'string') {
      const classes = current.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        selector += `.${classes.join('.')}`;
      }
    }
    
    // Add nth-child for specificity
    const siblings = Array.from(current.parentNode.children).filter(
      child => child.tagName === current.tagName
    );
    if (siblings.length > 1) {
      const index = siblings.indexOf(current) + 1;
      selector += `:nth-child(${index})`;
    }
    
    path.unshift(selector);
    current = current.parentNode;
  }

  return path.join(' > ');
}

/**
 * Find element by CSS selector with fallback strategies
 * @param {string} cssPath - CSS selector path
 * @returns {Element|null} Found element or null
 */
function findElementByCssPath(cssPath) {
  try {
    // Try exact match first
    const element = document.querySelector(cssPath);
    if (element) return element;
    
    // Fallback: try with more flexible selectors
    const parts = cssPath.split(' > ');
    let current = document.body;
    
    for (const part of parts) {
      const matches = current.querySelectorAll(part);
      if (matches.length === 0) return null;
      
      // Use first match if multiple found
      current = matches[0];
    }
    
    return current;
  } catch (error) {
    console.warn('Error finding element by CSS path:', error);
    return null;
  }
}

/**
 * Get text content around a range for anchoring
 * @param {Range} range - Text range
 * @param {number} prefixLength - Number of characters before selection
 * @param {number} suffixLength - Number of characters after selection
 * @returns {Object} Text quote anchor data
 */
function getTextQuote(range, prefixLength = 20, suffixLength = 20) {
  const text = range.toString();
  const startContainer = range.startContainer;
  const endContainer = range.endContainer;
  
  // Get prefix text
  let prefix = '';
  if (startContainer.nodeType === Node.TEXT_NODE) {
    const textContent = startContainer.textContent;
    const startOffset = range.startOffset;
    prefix = textContent.substring(Math.max(0, startOffset - prefixLength), startOffset);
  }
  
  // Get suffix text
  let suffix = '';
  if (endContainer.nodeType === Node.TEXT_NODE) {
    const textContent = endContainer.textContent;
    const endOffset = range.endOffset;
    suffix = textContent.substring(endOffset, Math.min(textContent.length, endOffset + suffixLength));
  }
  
  return {
    prefix,
    exact: text,
    suffix
  };
}

/**
 * Find text by quote anchor
 * @param {Object} textQuote - Text quote object with prefix, exact, suffix
 * @param {Element} rootElement - Root element to search within
 * @returns {Range|null} Found range or null
 */
function findTextByQuote(textQuote, rootElement = document.body) {
  const { prefix, exact, suffix } = textQuote;
  
  if (!exact) return null;
  
  // Create a tree walker to find text nodes
  const walker = document.createTreeWalker(
    rootElement,
    NodeFilter.SHOW_TEXT,
    null,
    false
  );
  
  let textNode;
  while (textNode = walker.nextNode()) {
    const textContent = textNode.textContent;
    const index = textContent.indexOf(exact);
    
    if (index !== -1) {
      // Verify prefix and suffix match
      const beforeText = textContent.substring(Math.max(0, index - prefix.length), index);
      const afterText = textContent.substring(index + exact.length, index + exact.length + suffix.length);
      
      if (beforeText.endsWith(prefix) && afterText.startsWith(suffix)) {
        const range = document.createRange();
        range.setStart(textNode, index);
        range.setEnd(textNode, index + exact.length);
        return range;
      }
    }
  }
  
  return null;
}

/**
 * Serialize a range to an anchor object
 * @param {Range} range - Text range to serialize
 * @returns {Object} Anchor object with cssPath and textQuote
 */
function serializeRange(range) {
  if (!range || range.collapsed) {
    return null;
  }
  
  const startElement = range.startContainer.nodeType === Node.TEXT_NODE 
    ? range.startContainer.parentElement 
    : range.startContainer;
  
  const endElement = range.endContainer.nodeType === Node.TEXT_NODE 
    ? range.endContainer.parentElement 
    : range.endContainer;
  
  // If start and end are in different elements, we need a more complex approach
  if (startElement !== endElement) {
    return serializeMultiElementRange(range);
  }
  
  const cssPath = generateCssPath(startElement);
  const textQuote = getTextQuote(range);
  
  return {
    cssPath,
    textQuote,
    startOffset: range.startOffset,
    endOffset: range.endOffset,
    startContainer: range.startContainer === startElement ? 'element' : 'text',
    endContainer: range.endContainer === endElement ? 'element' : 'text'
  };
}

/**
 * Serialize a range that spans multiple elements
 * @param {Range} range - Multi-element range
 * @returns {Object} Anchor object
 */
function serializeMultiElementRange(range) {
  const startElement = range.startContainer.nodeType === Node.TEXT_NODE 
    ? range.startContainer.parentElement 
    : range.startContainer;
  
  const endElement = range.endContainer.nodeType === Node.TEXT_NODE 
    ? range.endContainer.parentElement 
    : range.endContainer;
  
  return {
    cssPath: generateCssPath(startElement),
    endCssPath: generateCssPath(endElement),
    textQuote: getTextQuote(range),
    startOffset: range.startOffset,
    endOffset: range.endOffset,
    startContainer: range.startContainer === startElement ? 'element' : 'text',
    endContainer: range.endContainer === endElement ? 'element' : 'text',
    multiElement: true
  };
}

/**
 * Deserialize an anchor object back to a range
 * @param {Object} anchor - Anchor object
 * @returns {Range|null} Restored range or null
 */
function deserializeRange(anchor) {
  if (!anchor || !anchor.cssPath) {
    return null;
  }
  
  try {
    const startElement = findElementByCssPath(anchor.cssPath);
    if (!startElement) {
      console.warn('Could not find start element:', anchor.cssPath);
      return null;
    }
    
    if (anchor.multiElement) {
      return deserializeMultiElementRange(anchor, startElement);
    }
    
    // Single element range
    let range = document.createRange();
    
    if (anchor.startContainer === 'text') {
      // Find the text node within the element
      const walker = document.createTreeWalker(
        startElement,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      
      let textNode = walker.nextNode();
      if (textNode) {
        range.setStart(textNode, anchor.startOffset);
        range.setEnd(textNode, anchor.endOffset);
      } else {
        return null;
      }
    } else {
      // Element-based range
      range.setStart(startElement, anchor.startOffset);
      range.setEnd(startElement, anchor.endOffset);
    }
    
    // Verify the range contains the expected text
    if (range.toString() === anchor.textQuote.exact) {
      return range;
    }
    
    // Fallback: try to find by text quote
    const quoteRange = findTextByQuote(anchor.textQuote, startElement);
    if (quoteRange) {
      return quoteRange;
    }
    
    return null;
  } catch (error) {
    console.error('Error deserializing range:', error);
    return null;
  }
}

/**
 * Deserialize a multi-element range
 * @param {Object} anchor - Multi-element anchor object
 * @param {Element} startElement - Found start element
 * @returns {Range|null} Restored range or null
 */
function deserializeMultiElementRange(anchor, startElement) {
  const endElement = findElementByCssPath(anchor.endCssPath);
  if (!endElement) {
    console.warn('Could not find end element:', anchor.endCssPath);
    return null;
  }
  
  try {
    const range = document.createRange();
    
    // Set start
    if (anchor.startContainer === 'text') {
      const walker = document.createTreeWalker(
        startElement,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      const textNode = walker.nextNode();
      if (textNode) {
        range.setStart(textNode, anchor.startOffset);
      } else {
        return null;
      }
    } else {
      range.setStart(startElement, anchor.startOffset);
    }
    
    // Set end
    if (anchor.endContainer === 'text') {
      const walker = document.createTreeWalker(
        endElement,
        NodeFilter.SHOW_TEXT,
        null,
        false
      );
      const textNode = walker.nextNode();
      if (textNode) {
        range.setEnd(textNode, anchor.endOffset);
      } else {
        return null;
      }
    } else {
      range.setEnd(endElement, anchor.endOffset);
    }
    
    return range;
  } catch (error) {
    console.error('Error deserializing multi-element range:', error);
    return null;
  }
}

/**
 * Check if two ranges overlap
 * @param {Range} range1 - First range
 * @param {Range} range2 - Second range
 * @returns {boolean} True if ranges overlap
 */
function rangesOverlap(range1, range2) {
  if (!range1 || !range2) return false;
  
  const start1 = range1.startContainer === range1.endContainer 
    ? range1.startOffset 
    : 0;
  const end1 = range1.endOffset;
  
  const start2 = range2.startContainer === range2.endContainer 
    ? range2.startOffset 
    : 0;
  const end2 = range2.endOffset;
  
  return start1 < end2 && start2 < end1;
}

/**
 * Check if a range is already highlighted
 * @param {Range} range - Range to check
 * @returns {boolean} True if range contains highlights
 */
function isRangeHighlighted(range) {
  if (!range) return false;
  
  const contents = range.cloneContents();
  const highlightElements = contents.querySelectorAll('.sticky-highlight');
  
  return highlightElements.length > 0;
}

// ============================================================================
// STORAGE FUNCTIONS
// ============================================================================

// Storage keys
const STORAGE_KEYS = {
  HIGHLIGHTS: 'sticky_highlights',
  DRAWINGS: 'sticky_drawings',
  SETTINGS: 'sticky_settings'
};

// Default settings
const DEFAULT_SETTINGS = {
  highlightMode: true,
  highlightColor: 'yellow',
  scope: 'domain', // 'domain' or 'url'
  drawingEnabled: true
};

/**
 * Get domain from URL for domain-scoped storage
 * @param {string} url - Full URL
 * @returns {string} Domain
 */
function getDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Get storage key based on scope and URL
 * @param {string} url - Full URL
 * @param {string} scope - 'domain' or 'url'
 * @param {string} type - 'highlights' or 'drawings'
 * @returns {string} Storage key
 */
function getStorageKey(url, scope, type) {
  const base = scope === 'domain' ? getDomain(url) : url;
  return `${type}_${base}`;
}

/**
 * Get all highlights for a URL
 * @param {string} url - Full URL
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<Array>} Array of highlight objects
 */
async function getHighlights(url, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.HIGHLIGHTS);
    const result = await chrome.storage.local.get(key);
    return result[key] || [];
  } catch (error) {
    console.error('Error getting highlights:', error);
    return [];
  }
}

/**
 * Save highlights for a URL
 * @param {string} url - Full URL
 * @param {Array} highlights - Array of highlight objects
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<boolean>} Success status
 */
async function saveHighlights(url, highlights, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.HIGHLIGHTS);
    await chrome.storage.local.set({ [key]: highlights });
    return true;
  } catch (error) {
    console.error('Error saving highlights:', error);
    return false;
  }
}

/**
 * Get all drawings for a URL
 * @param {string} url - Full URL
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<Array>} Array of drawing objects
 */
async function getDrawings(url, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.DRAWINGS);
    const result = await chrome.storage.local.get(key);
    return result[key] || [];
  } catch (error) {
    console.error('Error getting drawings:', error);
    return [];
  }
}

/**
 * Save drawings for a URL
 * @param {string} url - Full URL
 * @param {Array} drawings - Array of drawing objects
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<boolean>} Success status
 */
async function saveDrawings(url, drawings, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.DRAWINGS);
    await chrome.storage.local.set({ [key]: drawings });
    return true;
  } catch (error) {
    console.error('Error saving drawings:', error);
    return false;
  }
}

/**
 * Get user settings
 * @returns {Promise<Object>} Settings object
 */
async function storageGetSettings() {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
    return { ...DEFAULT_SETTINGS, ...result[STORAGE_KEYS.SETTINGS] };
  } catch (error) {
    console.error('Error getting settings:', error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Save user settings
 * @param {Object} settings - Settings object
 * @returns {Promise<boolean>} Success status
 */
async function storageSaveSettings(settings) {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: settings });
    return true;
  } catch (error) {
    console.error('Error saving settings:', error);
    return false;
  }
}

/**
 * Clear all highlights for a URL
 * @param {string} url - Full URL
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<boolean>} Success status
 */
async function clearHighlights(url, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.HIGHLIGHTS);
    await chrome.storage.local.remove(key);
    return true;
  } catch (error) {
    console.error('Error clearing highlights:', error);
    return false;
  }
}

/**
 * Clear all drawings for a URL
 * @param {string} url - Full URL
 * @param {string} scope - 'domain' or 'url'
 * @returns {Promise<boolean>} Success status
 */
async function clearDrawings(url, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.DRAWINGS);
    await chrome.storage.local.remove(key);
    return true;
  } catch (error) {
    console.error('Error clearing drawings:', error);
    return false;
  }
}

// ============================================================================
// MAIN HIGHLIGHTER LOGIC
// ============================================================================

// Constants
const HIGHLIGHT_CLASS = 'sticky-highlight';
const DRAWING_OVERLAY_CLASS = 'sticky-drawing-overlay';
const TOGGLE_BUTTON_CLASS = 'sticky-toggle-button';
const CONTEXT_MENU_CLASS = 'sticky-context-menu';

// State management
let state = {
  highlightMode: true,
  highlightColor: 'yellow',
  scope: 'domain',
  drawingEnabled: true,
  drawingActive: false,
  currentTool: 'pen',
  highlights: [],
  drawings: [],
  mutationObserver: null,
  reapplyTimeout: null,
  contextMenu: null
};

/**
 * Initialize the highlighter
 */
async function initialize() {
  try {
    // Load settings and existing highlights
    const settings = await storageGetSettings();
    Object.assign(state, settings);
    
    const url = window.location.href;
    state.highlights = await getHighlights(url, state.scope);
    state.drawings = await getDrawings(url, state.scope);
    
    // Set up event listeners
    setupEventListeners();
    
    // Apply existing highlights
    await reapplyHighlights();
    // Apply again shortly after load to catch late content
    setTimeout(() => { reapplyHighlights(); }, 1000);
    
    // Set up drawing overlay
    setupDrawingOverlay();
    
    // Set up mutation observer for dynamic content
    setupMutationObserver();
    
    console.log('Sticky Highlights initialized');
  } catch (error) {
    console.error('Error initializing Sticky Highlights:', error);
  }
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Keyboard for highlighting (no auto mouseup highlight)
  document.addEventListener('keydown', handleKeyDown);
  
  // Context menu
  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('click', handleDocumentClick, true);
  
  // Keyboard shortcuts
  document.addEventListener('keydown', handleKeyboardShortcuts);
  
  // Storage change events
  chrome.storage.onChanged.addListener(handleStorageChange);
}

/**
 * Handle mouse up events for text selection
 * @param {MouseEvent} event - Mouse event
 */
function handleMouseUp(event) {
  if (!state.highlightMode) return;
  
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return;
  
  const range = selection.getRangeAt(0);
  if (!range || range.collapsed) return;
  
  // Check if selection is already highlighted
  if (isRangeHighlighted(range)) {
    console.log('Selection already highlighted, skipping');
    return;
  }
  
  // Check for overlaps with existing highlights
  if (hasOverlappingHighlights(range)) {
    console.log('Selection overlaps with existing highlights, skipping');
    return;
  }
  
  // Create highlight
  createHighlight(range, state.highlightColor);
  
  // Clear selection
  selection.removeAllRanges();
}

/**
 * Handle keyboard events
 * @param {KeyboardEvent} event - Keyboard event
 */
function handleKeyDown(event) {
  // 'H' key to highlight current selection
  if (event.key.toLowerCase() === 'h' && state.highlightMode) {
    // Ignore when user is typing in inputs or editable areas
    const active = document.activeElement;
    if (active && (active.isContentEditable || /^(input|textarea|select)$/i.test(active.tagName))) {
      return;
    }
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
      event.preventDefault();
      const range = selection.getRangeAt(0);
      if (range && !isRangeHighlighted(range) && !hasOverlappingHighlights(range)) {
        createHighlight(range, state.highlightColor);
        selection.removeAllRanges();
      }
    }
  }
}

/**
 * Handle keyboard shortcuts
 * @param {KeyboardEvent} event - Keyboard event
 */
function handleKeyboardShortcuts(event) {
  // Ctrl/Cmd + Shift + H to toggle highlight mode
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'h') {
    event.preventDefault();
    toggleHighlightMode();
  }
  
  // Ctrl/Cmd + Shift + D to toggle drawing mode
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
    event.preventDefault();
    toggleDrawingMode();
  }
}

/**
 * Handle context menu
 * @param {MouseEvent} event - Mouse event
 */
function handleContextMenu(event) {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) {
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY);
  }
}

/**
 * Handle document clicks (close context menu)
 * @param {MouseEvent} event - Mouse event
 */
function handleDocumentClick(event) {
  if (state.contextMenu && !state.contextMenu.contains(event.target)) {
    hideContextMenu();
  }
}

/**
 * Handle storage changes
 * @param {Object} changes - Storage changes
 * @param {string} area - Storage area
 */
function handleStorageChange(changes, area) {
  if (area !== 'local') return;
  
  // Reload highlights if they changed
  const url = window.location.href;
  const highlightKey = `sticky_highlights_${state.scope === 'domain' ? new URL(url).hostname : url}`;
  
  if (changes[highlightKey]) {
    state.highlights = changes[highlightKey].newValue || [];
    reapplyHighlights();
  }
}

/**
 * Check if a range overlaps with existing highlights
 * @param {Range} range - Range to check
 * @returns {boolean} True if overlaps
 */
function hasOverlappingHighlights(range) {
  const existingRanges = getExistingHighlightRanges();
  
  for (const existingRange of existingRanges) {
    if (rangesOverlap(range, existingRange)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Get ranges of existing highlights
 * @returns {Array} Array of ranges
 */
function getExistingHighlightRanges() {
  const ranges = [];
  const highlights = document.querySelectorAll(`.${HIGHLIGHT_CLASS}`);
  
  highlights.forEach(highlight => {
    const range = document.createRange();
    range.selectNodeContents(highlight);
    ranges.push(range);
  });
  
  return ranges;
}

/**
 * Create a highlight from a range
 * @param {Range} range - Text range
 * @param {string} color - Highlight color
 */
function createHighlight(range, color) {
  try {
    // Serialize the range for storage
    const anchor = serializeRange(range);
    if (!anchor) {
      console.warn('Could not serialize range');
      return;
    }
    
    // Create highlight element
    const highlightElement = document.createElement('span');
    highlightElement.className = `${HIGHLIGHT_CLASS} ${color}`;
    highlightElement.dataset.highlightId = generateId();
    highlightElement.classList.add('sticky-flash'); // brief emphasis
    
    // Wrap the range content
    range.surroundContents(highlightElement);
    // Bring into view and remove flash class after a moment
    highlightElement.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    setTimeout(() => highlightElement.classList.remove('sticky-flash'), 1500);
    
    // Add to storage
    const highlight = {
      id: highlightElement.dataset.highlightId,
      anchor,
      color,
      text: range.toString(),
      timestamp: Date.now()
    };
    
    state.highlights.push(highlight);
    saveHighlights(window.location.href, state.highlights, state.scope);
    
    console.log('Created highlight:', highlight);
  } catch (error) {
    console.error('Error creating highlight:', error);
  }
}

/**
 * Remove a highlight
 * @param {string} highlightId - Highlight ID
 */
function removeHighlight(highlightId) {
  const highlightElement = document.querySelector(`[data-highlight-id="${highlightId}"]`);
  if (highlightElement) {
    // Unwrap the content
    const parent = highlightElement.parentNode;
    while (highlightElement.firstChild) {
      parent.insertBefore(highlightElement.firstChild, highlightElement);
    }
    parent.removeChild(highlightElement);
  }
  
  // Remove from storage
  state.highlights = state.highlights.filter(h => h.id !== highlightId);
  saveHighlights(window.location.href, state.highlights, state.scope);
}

/**
 * Reapply all highlights from storage
 */
async function reapplyHighlights() {
  try {
    // Remove existing highlights first
    const existingHighlights = document.querySelectorAll(`.${HIGHLIGHT_CLASS}`);
    existingHighlights.forEach(el => {
      const parent = el.parentNode;
      while (el.firstChild) {
        parent.insertBefore(el.firstChild, el);
      }
      parent.removeChild(el);
    });
    
    // Reapply highlights from storage
    for (const highlight of state.highlights) {
      const range = deserializeRange(highlight.anchor);
      if (range && !isRangeHighlighted(range)) {
        const highlightElement = document.createElement('span');
        highlightElement.className = `${HIGHLIGHT_CLASS} ${highlight.color}`;
        highlightElement.dataset.highlightId = highlight.id;
        
        try {
          range.surroundContents(highlightElement);
        } catch (error) {
          console.warn('Could not reapply highlight:', error);
        }
      }
    }
    
    console.log(`Reapplied ${state.highlights.length} highlights`);
  } catch (error) {
    console.error('Error reapplying highlights:', error);
  }
}

/**
 * Set up mutation observer for dynamic content
 */
function setupMutationObserver() {
  state.mutationObserver = new MutationObserver((mutations) => {
    // Debounce reapply
    if (state.reapplyTimeout) {
      clearTimeout(state.reapplyTimeout);
    }
    
    state.reapplyTimeout = setTimeout(() => {
      reapplyHighlights();
    }, 1000);
  });
  
  state.mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
}

/**
 * Toggle highlight mode
 */
function toggleHighlightMode() {
  state.highlightMode = !state.highlightMode;
  saveSettings();
  console.log('Highlight mode:', state.highlightMode ? 'enabled' : 'disabled');
}

/**
 * Show context menu
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 */
function showContextMenu(x, y) {
  hideContextMenu();
  
  state.contextMenu = document.createElement('div');
  state.contextMenu.className = CONTEXT_MENU_CLASS;
  state.contextMenu.style.left = `${x}px`;
  state.contextMenu.style.top = `${y}px`;
  
  const highlightButton = document.createElement('button');
  highlightButton.className = 'sticky-context-menu-item';
  highlightButton.textContent = 'Highlight selection';
  highlightButton.onclick = () => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
      const range = selection.getRangeAt(0);
      if (range && !isRangeHighlighted(range) && !hasOverlappingHighlights(range)) {
        createHighlight(range, state.highlightColor);
        selection.removeAllRanges();
      }
    }
    hideContextMenu();
  };
  
  state.contextMenu.appendChild(highlightButton);
  document.body.appendChild(state.contextMenu);
}

/**
 * Hide context menu
 */
function hideContextMenu() {
  if (state.contextMenu) {
    state.contextMenu.remove();
    state.contextMenu = null;
  }
}

/**
 * Set up drawing overlay
 */
function setupDrawingOverlay() {
  if (!state.drawingEnabled) return;
  
  // Create toggle button
  const toggleButton = document.createElement('button');
  toggleButton.className = TOGGLE_BUTTON_CLASS;
  toggleButton.innerHTML = '✏️';
  toggleButton.title = 'Toggle drawing overlay';
  toggleButton.onclick = toggleDrawingMode;
  document.body.appendChild(toggleButton);
  
  // Create drawing overlay
  const overlay = document.createElement('div');
  overlay.className = DRAWING_OVERLAY_CLASS;
  overlay.id = 'sticky-drawing-overlay';
  
  const canvas = document.createElement('canvas');
  canvas.className = 'sticky-drawing-canvas';
  canvas.id = 'sticky-drawing-canvas';
  
  overlay.appendChild(canvas);
  document.body.appendChild(overlay);
  
  // Initialize canvas
  initializeCanvas(canvas);
  // Restore persisted drawings to canvas
  if (state.drawings && state.drawings.length) {
    const ctx = canvas.getContext('2d');
    redrawAllStrokes(ctx, state.drawings);
  }
}

/**
 * Initialize drawing canvas
 * @param {HTMLCanvasElement} canvas - Canvas element
 */
function initializeCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  
  // Set canvas size
  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Drawing events
  canvas.addEventListener('mousedown', startDrawing);
  canvas.addEventListener('mousemove', draw);
  canvas.addEventListener('mouseup', stopDrawing);
  canvas.addEventListener('mouseout', stopDrawing);
  
  function startDrawing(e) {
    if (!state.drawingActive) return;
    isDrawing = true;
    [lastX, lastY] = [e.clientX, e.clientY];
  }
  
  function draw(e) {
    if (!isDrawing || !state.drawingActive) return;
    
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(e.clientX, e.clientY);
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    [lastX, lastY] = [e.clientX, e.clientY];
  }
  
  function stopDrawing() {
    isDrawing = false;
  }
}

/**
 * Toggle drawing mode
 */
function toggleDrawingMode() {
  state.drawingActive = !state.drawingActive;
  
  const overlay = document.getElementById('sticky-drawing-overlay');
  const toggleButton = document.querySelector(`.${TOGGLE_BUTTON_CLASS}`);
  
  if (overlay) {
    overlay.classList.toggle('active', state.drawingActive);
  }
  
  if (toggleButton) {
    toggleButton.classList.toggle('active', state.drawingActive);
    toggleButton.innerHTML = state.drawingActive ? '✋' : '✏️';
  }
  
  console.log('Drawing mode:', state.drawingActive ? 'enabled' : 'disabled');
}

/**
 * Save settings
 */
async function saveSettings() {
  const settings = {
    highlightMode: state.highlightMode,
    highlightColor: state.highlightColor,
    scope: state.scope,
    drawingEnabled: state.drawingEnabled
  };
  
  await saveSettings(settings);
}

/**
 * Generate unique ID
 * @returns {string} Unique ID
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Clear all highlights on current page
 */
async function clearAllHighlights() {
  const highlights = document.querySelectorAll(`.${HIGHLIGHT_CLASS}`);
  highlights.forEach(el => {
    const parent = el.parentNode;
    while (el.firstChild) {
      parent.insertBefore(el.firstChild, el);
    }
    parent.removeChild(el);
  });
  
  state.highlights = [];
  await clearHighlights(window.location.href, state.scope);
  console.log('Cleared all highlights');
}

// Expose functions for popup communication
window.stickyHighlights = {
  getState: () => ({ ...state }),
  setColor: (color) => { state.highlightColor = color; saveSettings(); },
  setScope: (scope) => { state.scope = scope; saveSettings(); },
  toggleHighlightMode,
  toggleDrawingMode,
  clearAllHighlights,
  removeHighlight,
  getHighlights: () => state.highlights,
  createHighlight
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
