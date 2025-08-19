/**
 * Storage wrapper for chrome.storage.local with typed helpers
 * Manages highlights and drawings per URL with quota protection
 */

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
export async function getHighlights(url, scope = 'domain') {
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
export async function saveHighlights(url, highlights, scope = 'domain') {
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
export async function getDrawings(url, scope = 'domain') {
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
export async function saveDrawings(url, drawings, scope = 'domain') {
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
export async function getSettings() {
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
export async function saveSettings(settings) {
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
export async function clearHighlights(url, scope = 'domain') {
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
export async function clearDrawings(url, scope = 'domain') {
  try {
    const key = getStorageKey(url, scope, STORAGE_KEYS.DRAWINGS);
    await chrome.storage.local.remove(key);
    return true;
  } catch (error) {
    console.error('Error clearing drawings:', error);
    return false;
  }
}

/**
 * Get storage usage info
 * @returns {Promise<Object>} Usage statistics
 */
export async function getStorageUsage() {
  try {
    const result = await chrome.storage.local.get(null);
    const totalBytes = JSON.stringify(result).length;
    const totalKB = Math.round(totalBytes / 1024);
    
    return {
      totalBytes,
      totalKB,
      items: Object.keys(result).length,
      quota: 5242880, // 5MB limit for chrome.storage.local
      quotaKB: 5120
    };
  } catch (error) {
    console.error('Error getting storage usage:', error);
    return { totalBytes: 0, totalKB: 0, items: 0, quota: 5242880, quotaKB: 5120 };
  }
}
