/**
 * Sticky Highlights - Popup Script
 * Handles popup UI interactions and communication with content script
 */

// DOM elements
const elements = {
  status: document.getElementById('status'),
  highlightToggle: document.getElementById('highlightToggle'),
  colorOptions: document.querySelectorAll('.color-option'),
  scopeOptions: document.querySelectorAll('.scope-option'),
  highlightsList: document.getElementById('highlightsList'),
  highlightCount: document.getElementById('highlightCount'),
  storageUsage: document.getElementById('storageUsage'),
  clearAllBtn: document.getElementById('clearAllBtn')
};

// State
let currentState = {
  highlightMode: true,
  highlightColor: 'yellow',
  scope: 'domain',
  highlights: []
};

/**
 * Initialize popup
 */
async function initialize() {
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Read settings from storage (content script is injected via manifest now)
    const settings = await chrome.storage.local.get('sticky_settings');
    const cfg = settings.sticky_settings || {};
    currentState.highlightMode = cfg.mode ?? true;
    currentState.highlightColor = cfg.color || 'yellow';
    
    // Update UI
    updateUI();
    
    // Set up event listeners
    setupEventListeners(tab.id);
    
    console.log('Popup initialized');
  } catch (error) {
    console.error('Error initializing popup:', error);
    elements.status.textContent = 'Error';
    elements.status.classList.remove('active');
  }
}

/**
 * Update UI based on current state
 */
function updateUI() {
  // Update status
  elements.status.textContent = currentState.highlightMode ? 'Active' : 'Disabled';
  elements.status.classList.toggle('active', currentState.highlightMode);
  
  // Update highlight toggle
  elements.highlightToggle.classList.toggle('active', currentState.highlightMode);
  
  // Update color picker
  elements.colorOptions.forEach(option => {
    option.classList.toggle('active', option.dataset.color === currentState.highlightColor);
  });
  
  // Update scope selector
  elements.scopeOptions.forEach(option => {
    option.classList.toggle('active', option.dataset.scope === currentState.scope);
  });
  
  // Update highlights list
  updateHighlightsList();
  
  // Update stats
  updateStats();
}

/**
 * Set up event listeners
 * @param {number} tabId - Current tab ID
 */
function setupEventListeners(tabId) {
  // Highlight toggle
  elements.highlightToggle.addEventListener('click', async () => {
    try {
      const s = await chrome.storage.local.get('sticky_settings');
      const prev = s.sticky_settings || {};
      const next = { ...prev, mode: !(prev.mode ?? true) };
      await chrome.storage.local.set({ sticky_settings: next });
      currentState.highlightMode = next.mode;
      updateUI();
    } catch (error) {
      console.error('Error toggling highlight mode:', error);
    }
  });
  
  // Color picker
  elements.colorOptions.forEach(option => {
    option.addEventListener('click', async () => {
      const color = option.dataset.color;
      try {
        const s = await chrome.storage.local.get('sticky_settings');
        const next = { ...(s.sticky_settings || {}), color };
        await chrome.storage.local.set({ sticky_settings: next });
        currentState.highlightColor = color;
        updateUI();
      } catch (error) {
        console.error('Error setting color:', error);
      }
    });
  });
  
  // Scope selector
  elements.scopeOptions.forEach(option => {
    option.addEventListener('click', async () => {
      const scope = option.dataset.scope;
      try {
        const s = await chrome.storage.local.get('sticky_settings');
        const next = { ...(s.sticky_settings || {}), scope };
        await chrome.storage.local.set({ sticky_settings: next });
        currentState.scope = scope;
        updateUI();
      } catch (error) {
        console.error('Error setting scope:', error);
      }
    });
  });
  
  // Clear all button
  elements.clearAllBtn.addEventListener('click', async () => {
    if (confirm('Are you sure you want to clear all highlights on this page?')) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          function: async () => { await window.stickyHighlights?.clearAllHighlights?.(); }
        });
        
        currentState.highlights = [];
        updateUI();
      } catch (error) {
        console.error('Error clearing highlights:', error);
      }
    }
  });
}

/**
 * Update highlights list
 */
function updateHighlightsList() {
  if (currentState.highlights.length === 0) {
    elements.highlightsList.innerHTML = '<div class="empty-state">No highlights yet</div>';
    return;
  }
  
  elements.highlightsList.innerHTML = currentState.highlights
    .map(highlight => createHighlightItem(highlight))
    .join('');
  
  // Add event listeners to highlight items
  elements.highlightsList.querySelectorAll('.highlight-item').forEach((item, index) => {
    const highlight = currentState.highlights[index];
    
    // Jump to highlight
    item.querySelector('.btn-primary').addEventListener('click', () => {
      jumpToHighlight(highlight);
    });
    
    // Delete highlight
    item.querySelector('.btn-danger').addEventListener('click', () => {
      deleteHighlight(highlight.id);
    });
  });
}

/**
 * Create highlight item HTML
 * @param {Object} highlight - Highlight object
 * @returns {string} HTML string
 */
function createHighlightItem(highlight) {
  const text = highlight.text || 'Unknown text';
  const truncatedText = text.length > 50 ? text.substring(0, 50) + '...' : text;
  const colorClass = `color-${highlight.color}`;
  
  return `
    <div class="highlight-item">
      <div class="highlight-text" title="${text}">${truncatedText}</div>
      <div class="highlight-actions">
        <button class="btn btn-primary" title="Jump to highlight">👁</button>
        <button class="btn btn-danger" title="Delete highlight">🗑</button>
      </div>
    </div>
  `;
}

/**
 * Jump to highlight on page
 * @param {Object} highlight - Highlight object
 */
async function jumpToHighlight(highlight) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: (highlightId) => {
        const element = document.querySelector(`[data-highlight-id="${highlightId}"]`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          element.style.animation = 'sticky-pulse 1s ease-in-out infinite alternate';
          setTimeout(() => {
            element.style.animation = '';
          }, 2000);
        }
      },
      args: [highlight.id]
    });
  } catch (error) {
    console.error('Error jumping to highlight:', error);
  }
}

/**
 * Delete highlight
 * @param {string} highlightId - Highlight ID
 */
async function deleteHighlight(highlightId) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: async (highlightId) => { await window.stickyHighlights?.removeHighlight?.(highlightId); },
      args: [highlightId]
    });
    
    // Remove from local state
    currentState.highlights = currentState.highlights.filter(h => h.id !== highlightId);
    updateUI();
  } catch (error) {
    console.error('Error deleting highlight:', error);
  }
}

/**
 * Update statistics
 */
async function updateStats() {
  try {
    // Update highlight count
    elements.highlightCount.textContent = `${currentState.highlights.length} highlight${currentState.highlights.length !== 1 ? 's' : ''}`;
    
    // Get storage usage
    const usage = await getStorageUsage();
    elements.storageUsage.textContent = `${usage.totalKB} KB`;
    
    // Show warning if approaching quota
    if (usage.totalKB > usage.quotaKB * 0.8) {
      elements.storageUsage.style.color = '#dc3545';
      elements.storageUsage.title = 'Storage usage is high';
    } else {
      elements.storageUsage.style.color = '#666';
      elements.storageUsage.title = '';
    }
  } catch (error) {
    console.error('Error updating stats:', error);
  }
}

/**
 * Get storage usage
 * @returns {Promise<Object>} Usage statistics
 */
async function getStorageUsage() {
  try {
    const result = await chrome.storage.local.get(null);
    const totalBytes = JSON.stringify(result).length;
    const totalKB = Math.round(totalBytes / 1024);
    
    return {
      totalBytes,
      totalKB,
      items: Object.keys(result).length,
      quota: 5242880, // 5MB limit
      quotaKB: 5120
    };
  } catch (error) {
    console.error('Error getting storage usage:', error);
    return { totalBytes: 0, totalKB: 0, items: 0, quota: 5242880, quotaKB: 5120 };
  }
}

/**
 * Refresh highlights from content script
 */
async function refreshHighlights() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: async () => (await window.stickyHighlights?.getHighlights?.()) || []
    });
    if (results[0] && Array.isArray(results[0].result)) {
      currentState.highlights = results[0].result;
      updateUI();
    }
  } catch (error) {
    console.error('Error refreshing highlights:', error);
  }
}

// Listen for storage changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    // Refresh highlights when storage changes
    refreshHighlights();
  }
});

// Initialize when popup opens
document.addEventListener('DOMContentLoaded', initialize);

// Refresh highlights when popup gains focus
window.addEventListener('focus', refreshHighlights);
