/**
 * Sticky Highlights - Background Service Worker
 * Handles context menu creation and extension lifecycle
 */

// Context menu ID
const CONTEXT_MENU_ID = 'sticky-highlight-selection';

/**
 * Initialize the background service worker
 */
function initialize() {
  // Create context menu
  createContextMenu();
  
  // Set up event listeners
  chrome.runtime.onInstalled.addListener(handleInstalled);
  chrome.runtime.onStartup.addListener(handleStartup);
  chrome.contextMenus.onClicked.addListener(handleContextMenuClick);
  
  console.log('Sticky Highlights background service worker initialized');
}

/**
 * Create context menu for text selection
 */
function createContextMenu() {
  chrome.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: 'Highlight selection',
    contexts: ['selection'],
    documentUrlPatterns: ['<all_urls>']
  });
}

/**
 * Handle extension installation
 * @param {Object} details - Installation details
 */
function handleInstalled(details) {
  if (details.reason === 'install') {
    console.log('Sticky Highlights installed');
    
    // Set default settings
    chrome.storage.local.set({
      sticky_settings: {
        highlightMode: true,
        highlightColor: 'yellow',
        scope: 'domain',
        drawingEnabled: true
      }
    });
  } else if (details.reason === 'update') {
    console.log('Sticky Highlights updated to version', chrome.runtime.getManifest().version);
  }
}

/**
 * Handle extension startup
 */
function handleStartup() {
  console.log('Sticky Highlights started');
  createContextMenu();
}

/**
 * Handle context menu clicks
 * @param {Object} info - Context menu info
 * @param {chrome.tabs.Tab} tab - Current tab
 */
async function handleContextMenuClick(info, tab) {
  if (info.menuItemId === CONTEXT_MENU_ID) {
    try {
      // Content script loads via manifest v3; no manual inject
      
      // Trigger highlight via injecting a small function that simulates 'H'
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: () => {
          const e = new KeyboardEvent('keydown', { key: 'h' });
          document.dispatchEvent(e);
        }
      });
    } catch (error) {
      console.error('Error handling context menu click:', error);
    }
  }
}

// Initialize when service worker starts
initialize();
