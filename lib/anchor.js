/**
 * Anchor serialization library for robust text selection persistence
 * Uses CSS selectors + textQuote for reliable highlight restoration
 */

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
export function serializeRange(range) {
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
export function deserializeRange(anchor) {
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
export function rangesOverlap(range1, range2) {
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
export function isRangeHighlighted(range) {
  if (!range) return false;
  
  const contents = range.cloneContents();
  const highlightElements = contents.querySelectorAll('.sticky-highlight');
  
  return highlightElements.length > 0;
}
