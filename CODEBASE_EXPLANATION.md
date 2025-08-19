# Sticky Highlights - Codebase Explanation

## Overview

This Chrome extension implements a robust text highlighting system with persistent storage, drawing overlay, and a clean user interface. The architecture follows Manifest V3 standards with a modular design for maintainability and performance.

## Architecture Overview

### Manifest V3 Structure
The extension uses Chrome's Manifest V3 architecture with three main components:

1. **Background Service Worker** (`background/service.js`)
   - Handles extension lifecycle events
   - Creates context menu items
   - Manages cross-tab communication

2. **Content Script** (`content/highlighter-bundle.js`)
   - Runs in the context of web pages
   - Handles DOM manipulation and user interactions
   - Manages highlight creation, storage, and restoration

3. **Popup Interface** (`popup/popup.html`, `popup/popup.js`)
   - Provides user settings and highlight management
   - Communicates with content script via chrome.scripting API

## Core Components Explained

### 1. Text Anchoring System (`lib/anchor.js`)

The anchoring system is the heart of the extension, ensuring highlights persist reliably across page visits.

#### How Selection → Range → Anchor Serialization Works

```javascript
// 1. User selects text, creating a Range object
const range = window.getSelection().getRangeAt(0);

// 2. Range is serialized to an anchor object
const anchor = serializeRange(range);
// Result: {
//   cssPath: "div.content > p:nth-child(2)",
//   textQuote: { prefix: "...", exact: "selected text", suffix: "..." },
//   startOffset: 5,
//   endOffset: 18,
//   startContainer: "text",
//   endContainer: "text"
// }
```

#### CSS Path Generation
The system generates unique CSS selectors for elements:

```javascript
function generateCssPath(element) {
  // Prioritizes ID (most specific)
  if (element.id) {
    return `#${element.id}`;
  }
  
  // Falls back to class + nth-child
  const classes = element.className.split(' ').filter(c => c.trim());
  let selector = element.tagName.toLowerCase();
  if (classes.length > 0) {
    selector += `.${classes.join('.')}`;
  }
  
  // Adds nth-child for specificity
  const siblings = Array.from(element.parentNode.children)
    .filter(child => child.tagName === element.tagName);
  if (siblings.length > 1) {
    const index = siblings.indexOf(element) + 1;
    selector += `:nth-child(${index})`;
  }
  
  return selector;
}
```

#### TextQuote Anchoring
For additional reliability, the system stores surrounding text context:

```javascript
function getTextQuote(range, prefixLength = 20, suffixLength = 20) {
  const text = range.toString();
  const startContainer = range.startContainer;
  
  // Get text before selection
  let prefix = '';
  if (startContainer.nodeType === Node.TEXT_NODE) {
    const textContent = startContainer.textContent;
    const startOffset = range.startOffset;
    prefix = textContent.substring(Math.max(0, startOffset - prefixLength), startOffset);
  }
  
  // Get text after selection
  let suffix = '';
  // ... similar logic for end container
  
  return { prefix, exact: text, suffix };
}
```

#### Why CSS Path + TextQuote?
This dual approach provides maximum reliability:

1. **CSS Path**: Fast, precise element location
2. **TextQuote**: Fallback when DOM structure changes
3. **Conflict Resolution**: TextQuote verifies the correct text is found
4. **Multi-element Support**: Handles selections spanning multiple DOM elements

### 2. Storage System (`lib/storage.js`)

The storage system manages data persistence with efficient organization and quota management.

#### Data Structure
```javascript
// Storage keys follow pattern: type_scope_identifier
const key = `sticky_highlights_${scope === 'domain' ? hostname : fullUrl}`;

// Highlight object structure
const highlight = {
  id: "unique_id",
  anchor: { /* serialized range data */ },
  color: "yellow",
  text: "highlighted text",
  timestamp: 1234567890
};
```

#### Scope Management
- **Domain Scope**: Highlights shared across all pages on same domain
- **URL Scope**: Highlights specific to exact URL
- **Storage Efficiency**: Domain scope reduces storage overhead

#### Quota Protection
```javascript
async function getStorageUsage() {
  const result = await chrome.storage.local.get(null);
  const totalBytes = JSON.stringify(result).length;
  const totalKB = Math.round(totalBytes / 1024);
  
  return {
    totalBytes,
    totalKB,
    quota: 5242880, // 5MB limit
    quotaKB: 5120
  };
}
```

### 3. Content Script (`content/highlighter-bundle.js`)

The content script orchestrates all user interactions and DOM manipulation.

#### State Management
```javascript
let state = {
  highlightMode: true,        // Enable/disable highlighting
  highlightColor: 'yellow',   // Current color
  scope: 'domain',           // Storage scope
  drawingEnabled: true,      // Drawing overlay toggle
  drawingActive: false,      // Drawing mode state
  highlights: [],            // Current page highlights
  mutationObserver: null,    // DOM change detection
  reapplyTimeout: null       // Debounced reapply
};
```

#### Event Handling
The script listens for multiple event types:

1. **Mouse Events**: Text selection and highlighting
2. **Keyboard Events**: Shortcuts and 'H' key highlighting
3. **Context Menu**: Right-click highlighting
4. **Storage Changes**: Cross-tab synchronization
5. **DOM Changes**: Dynamic content reapplication

#### Overlap Prevention
```javascript
function hasOverlappingHighlights(range) {
  const existingRanges = getExistingHighlightRanges();
  
  for (const existingRange of existingRanges) {
    if (rangesOverlap(range, existingRange)) {
      return true; // Prevent overlap
    }
  }
  
  return false;
}
```

#### Dynamic Content Support
```javascript
function setupMutationObserver() {
  state.mutationObserver = new MutationObserver((mutations) => {
    // Debounce reapply to prevent excessive DOM manipulation
    if (state.reapplyTimeout) {
      clearTimeout(state.reapplyTimeout);
    }
    
    state.reapplyTimeout = setTimeout(() => {
      reapplyHighlights();
    }, 1000);
  });
  
  // Watch for DOM changes
  state.mutationObserver.observe(document.body, {
    childList: true,    // New elements added/removed
    subtree: true,      // Watch all descendants
    characterData: true // Text content changes
  });
}
```

### 4. Drawing Overlay

The drawing overlay provides a canvas-based drawing interface:

```javascript
function setupDrawingOverlay() {
  // Create floating toggle button
  const toggleButton = document.createElement('button');
  toggleButton.className = TOGGLE_BUTTON_CLASS;
  toggleButton.innerHTML = '✏️';
  toggleButton.onclick = toggleDrawingMode;
  
  // Create full-screen canvas overlay
  const overlay = document.createElement('div');
  overlay.className = DRAWING_OVERLAY_CLASS;
  
  const canvas = document.createElement('canvas');
  canvas.className = 'sticky-drawing-canvas';
  
  // Initialize drawing functionality
  initializeCanvas(canvas);
}
```

#### Canvas Management
- **Full-screen overlay**: Covers entire viewport
- **High z-index**: Ensures visibility above page content
- **Pointer events**: Controlled to prevent interference
- **Resize handling**: Adapts to window size changes

### 5. Popup Interface (`popup/popup.html`, `popup/popup.js`)

The popup provides a clean, responsive interface for managing highlights.

#### Communication with Content Script
```javascript
// Inject and execute functions in content script
await chrome.scripting.executeScript({
  target: { tabId: tab.id },
  function: () => window.stickyHighlights?.getState() || {}
});
```

#### UI Components
1. **Status Indicator**: Shows highlight mode state
2. **Color Picker**: Three color options (yellow, green, pink)
3. **Scope Selector**: Domain vs URL storage
4. **Highlights List**: Scrollable list with actions
5. **Statistics**: Count and storage usage
6. **Clear All Button**: Bulk deletion

#### Real-time Updates
```javascript
// Listen for storage changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    refreshHighlights(); // Update UI
  }
});
```

## Performance Considerations

### 1. Debounced Operations
- **Reapply**: 1-second debounce prevents excessive DOM manipulation
- **Storage**: Batched operations reduce API calls
- **Canvas**: Efficient drawing with minimal redraws

### 2. Memory Management
- **Event Listeners**: Proper cleanup on page unload
- **Observers**: Disconnect mutation observers
- **Timeouts**: Clear debounced timeouts

### 3. Storage Efficiency
- **Minimal Data**: Only essential information stored
- **Compression**: Efficient JSON serialization
- **Cleanup**: Automatic removal of invalid anchors

## Security and Privacy

### 1. Minimal Permissions
```json
{
  "permissions": [
    "storage",      // Data persistence
    "activeTab",    // Current tab access
    "scripting",    // Content script injection
    "contextMenus"  // Right-click menu
  ]
}
```

### 2. Data Isolation
- **Local Storage**: All data stays on device
- **No Network**: No external requests
- **No Analytics**: No tracking or telemetry

### 3. Content Security
- **CSP Compliance**: Works with strict content security policies
- **XSS Prevention**: Sanitized DOM manipulation
- **Error Handling**: Graceful failure modes

## Error Handling and Resilience

### 1. Anchor Recovery
```javascript
function deserializeRange(anchor) {
  try {
    // Primary: CSS path lookup
    const element = findElementByCssPath(anchor.cssPath);
    if (!element) {
      // Fallback: Text quote search
      return findTextByQuote(anchor.textQuote);
    }
    // ... range creation
  } catch (error) {
    console.warn('Could not restore highlight:', error);
    return null;
  }
}
```

### 2. Storage Failures
```javascript
async function saveHighlights(url, highlights, scope) {
  try {
    await chrome.storage.local.set({ [key]: highlights });
    return true;
  } catch (error) {
    console.error('Storage error:', error);
    return false; // Graceful degradation
  }
}
```

### 3. DOM Manipulation Safety
```javascript
function createHighlight(range, color) {
  try {
    const anchor = serializeRange(range);
    if (!anchor) return; // Skip invalid ranges
    
    const highlightElement = document.createElement('span');
    range.surroundContents(highlightElement);
    // ... save to storage
  } catch (error) {
    console.error('Highlight creation failed:', error);
  }
}
```

## Future Enhancements

### 1. Advanced Anchoring
- **Machine Learning**: Better text matching algorithms
- **Semantic Anchoring**: Content-aware positioning
- **Visual Anchoring**: Screenshot-based positioning

### 2. Enhanced Storage
- **Sync Storage**: Cross-device synchronization
- **IndexedDB**: Larger storage capacity
- **Compression**: Reduce storage footprint

### 3. Collaboration Features
- **Shared Highlights**: Multi-user highlighting
- **Export/Import**: Data portability
- **Cloud Sync**: Optional cloud storage

### 4. Performance Optimizations
- **WebAssembly**: Faster text processing
- **Service Workers**: Background processing
- **Virtual Scrolling**: Large highlight lists

## Debugging and Development

### 1. Console Logging
```javascript
console.log('Sticky Highlights initialized');
console.log(`Reapplied ${state.highlights.length} highlights`);
console.warn('Could not find element:', cssPath);
```

### 2. Error Tracking
- **Try-catch blocks**: Comprehensive error handling
- **Graceful degradation**: Continue operation after errors
- **User feedback**: Clear error messages

### 3. Development Tools
- **Chrome DevTools**: Debug content scripts
- **Extension Inspector**: Debug popup and background
- **Storage Inspector**: Monitor data persistence

This architecture provides a robust, performant, and user-friendly highlighting system that can handle real-world web content while maintaining data integrity and user privacy.
