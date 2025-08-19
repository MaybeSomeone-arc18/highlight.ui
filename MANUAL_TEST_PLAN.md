# Manual Test Plan - Sticky Highlights Extension

## Pre-Test Setup
1. **Load Extension**: Go to `chrome://extensions/`, enable Developer Mode, click "Load unpacked", select the extension folder
2. **Pin Extension**: Pin the extension to the toolbar for easy access
3. **Open Test Page**: Navigate to a text-heavy website (e.g., Wikipedia, news site, or any page with substantial text content)

## Test Cases

### 1. Basic Highlighting Functionality
**Objective**: Verify basic text highlighting works
- [ ] Select text on the page
- [ ] Press 'H' key
- [ ] Verify text is highlighted in yellow
- [ ] Verify highlight persists after page refresh
- [ ] Verify highlight appears in popup list

### 2. Context Menu Highlighting
**Objective**: Test right-click context menu
- [ ] Select text on the page
- [ ] Right-click the selection
- [ ] Click "Highlight selection" from context menu
- [ ] Verify text is highlighted
- [ ] Verify highlight is saved

### 3. Multiple Color Support
**Objective**: Test different highlight colors
- [ ] Open popup (click extension icon)
- [ ] Change color to green
- [ ] Select and highlight new text
- [ ] Verify highlight is green
- [ ] Change color to pink
- [ ] Select and highlight new text
- [ ] Verify highlight is pink
- [ ] Change back to yellow
- [ ] Verify new highlights are yellow

### 4. Overlap Prevention
**Objective**: Test that overlapping highlights are prevented
- [ ] Create a highlight on some text
- [ ] Try to highlight text that overlaps with existing highlight
- [ ] Verify new highlight is not created
- [ ] Check console for overlap warning message

### 5. Duplicate Prevention
**Objective**: Test that duplicate highlights are prevented
- [ ] Select text that is already highlighted
- [ ] Try to highlight it again
- [ ] Verify no duplicate highlight is created
- [ ] Check console for duplicate warning message

### 6. Dynamic Content Support
**Objective**: Test highlights on dynamic pages
- [ ] Go to a dynamic website (e.g., Twitter, Reddit)
- [ ] Create highlights on content
- [ ] Scroll to load more content
- [ ] Verify existing highlights remain
- [ ] Create highlights on new content
- [ ] Refresh page
- [ ] Verify all highlights are restored

### 7. Popup Functionality
**Objective**: Test popup interface
- [ ] Open popup
- [ ] Verify highlight count is displayed
- [ ] Verify storage usage is shown
- [ ] Test highlight toggle (enable/disable)
- [ ] Test color picker
- [ ] Test scope selector (domain vs URL)
- [ ] Click "Jump to" button on a highlight
- [ ] Verify page scrolls to highlight
- [ ] Click "Delete" button on a highlight
- [ ] Verify highlight is removed from page and list

### 8. Clear All Functionality
**Objective**: Test clearing all highlights
- [ ] Create multiple highlights on a page
- [ ] Open popup
- [ ] Click "Clear All Highlights"
- [ ] Confirm deletion
- [ ] Verify all highlights are removed
- [ ] Refresh page
- [ ] Verify highlights don't return

### 9. Storage Scope Testing
**Objective**: Test domain vs URL scope
- [ ] Set scope to "Domain" in popup
- [ ] Create highlights on a page
- [ ] Navigate to different page on same domain
- [ ] Verify highlights are shared
- [ ] Change scope to "Full URL"
- [ ] Create highlights on current page
- [ ] Navigate to different page on same domain
- [ ] Verify highlights are not shared
- [ ] Return to original page
- [ ] Verify highlights are still there

### 10. Keyboard Shortcuts
**Objective**: Test keyboard shortcuts
- [ ] Select text and press 'H'
- [ ] Verify highlight is created
- [ ] Press Ctrl+Shift+H (or Cmd+Shift+H on Mac)
- [ ] Verify highlight mode toggles
- [ ] Try to highlight text when mode is disabled
- [ ] Verify no highlight is created
- [ ] Press Ctrl+Shift+D (or Cmd+Shift+D on Mac)
- [ ] Verify drawing mode toggles

### 11. Drawing Overlay
**Objective**: Test drawing functionality
- [ ] Look for floating pencil button (bottom-right corner)
- [ ] Click pencil button to enable drawing mode
- [ ] Draw on the page with mouse
- [ ] Verify drawing appears
- [ ] Click pencil button again to disable
- [ ] Verify drawing mode is disabled
- [ ] Try to draw when disabled
- [ ] Verify no drawing occurs

### 12. Error Handling
**Objective**: Test error scenarios
- [ ] Try to highlight text in input fields
- [ ] Verify no errors occur
- [ ] Try to highlight text in iframes
- [ ] Verify behavior is handled gracefully
- [ ] Check browser console for any error messages
- [ ] Verify extension continues to work after errors

### 13. Performance Testing
**Objective**: Test performance with many highlights
- [ ] Create 20+ highlights on a page
- [ ] Verify page performance is acceptable
- [ ] Scroll and interact with page
- [ ] Verify no lag or freezing
- [ ] Check storage usage in popup
- [ ] Verify it's reasonable (< 1MB for 20 highlights)

### 14. Cross-Page Persistence
**Objective**: Test highlights persist across different pages
- [ ] Create highlights on multiple pages
- [ ] Close and reopen browser
- [ ] Navigate to pages with highlights
- [ ] Verify highlights are restored
- [ ] Test on different domains
- [ ] Verify domain-scoped highlights work correctly

### 15. Extension Reload
**Objective**: Test extension reload functionality
- [ ] Create some highlights
- [ ] Go to `chrome://extensions/`
- [ ] Click "Reload" on the extension
- [ ] Navigate back to page with highlights
- [ ] Verify highlights are still there
- [ ] Test highlighting still works

## Expected Results

### Success Criteria
- [ ] All highlights are created and saved correctly
- [ ] Highlights persist across page refreshes and browser restarts
- [ ] Popup shows correct information and functions properly
- [ ] No console errors or warnings
- [ ] Performance remains acceptable with many highlights
- [ ] Drawing overlay works as expected
- [ ] Keyboard shortcuts function correctly
- [ ] Context menu appears and works
- [ ] Storage scope switching works correctly

### Known Issues to Watch For
- [ ] Highlights may not work perfectly on heavily dynamic sites (SPAs)
- [ ] Some sites may override highlight styles
- [ ] Cross-frame highlighting is not supported
- [ ] Storage quota is limited to 5MB

## Post-Test Cleanup
1. **Clear Test Data**: Use "Clear All Highlights" in popup
2. **Reset Settings**: Set color back to yellow, scope to domain
3. **Close Test Pages**: Close all test browser tabs
4. **Check Storage**: Verify storage usage is reasonable

## Reporting
- Document any bugs found with steps to reproduce
- Note any performance issues
- Record any unexpected behavior
- Test on different types of websites
- Verify functionality across different Chrome versions
