# Sticky Highlights - Chrome Extension

A powerful Chrome extension for highlighting text on any webpage and persisting highlights across visits. Features include robust text anchoring, drawing overlay, and a clean popup interface.

## Features

### Core Highlighting
- **Text Selection**: Select any text on a webpage to highlight it
- **Persistent Storage**: Highlights are saved per URL/domain and restored on revisit
- **Multiple Colors**: Choose from yellow, green, or pink highlights
- **Robust Anchoring**: Uses CSS selectors + textQuote for reliable highlight restoration
- **Overlap Prevention**: Prevents duplicate or overlapping highlights
- **Dynamic Content Support**: Automatically reapplies highlights on dynamic page changes

### Drawing Overlay
- **Canvas Drawing**: Draw directly on webpages with a full-screen overlay
- **Floating Toggle**: Easy access with a floating button
- **Multiple Tools**: Pen, rectangle, arrow, and erase tools
- **Persistent Drawings**: Drawings are saved and restored per URL

### User Interface
- **Clean Popup**: Modern, responsive popup interface
- **Highlight Management**: List, jump to, and delete individual highlights
- **Settings Control**: Toggle highlight mode, change colors, set storage scope
- **Statistics**: View highlight count and storage usage
- **Keyboard Shortcuts**: Quick access to common functions

## Installation

### Development Installation

1. **Clone or download** this repository
2. **Open Chrome** and navigate to `chrome://extensions/`
3. **Enable Developer Mode** (toggle in top-right corner)
4. **Click "Load unpacked"** and select the extension folder
5. **Pin the extension** to your toolbar for easy access

### Production Installation

1. **Create a ZIP file** of the extension folder
2. **Upload to Chrome Web Store** (requires developer account)
3. **Install from Chrome Web Store**

## Usage

### Basic Highlighting
1. **Select text** on any webpage
2. **Press 'H'** or use the context menu to highlight
3. **Highlights persist** when you revisit the page

### Advanced Features
- **Toggle highlight mode**: Use the popup or Ctrl+Shift+H
- **Change colors**: Select from yellow, green, or pink in the popup
- **Storage scope**: Choose domain-wide or URL-specific storage
- **Drawing mode**: Click the floating pencil button or press Ctrl+Shift+D

### Keyboard Shortcuts
- `H` - Highlight selected text
- `Ctrl+Shift+H` - Toggle highlight mode
- `Ctrl+Shift+D` - Toggle drawing mode

## Technical Architecture

### Manifest V3 Structure
- **Background Service Worker**: Handles context menu and lifecycle events
- **Content Script**: Manages DOM manipulation and user interactions
- **Popup**: Provides settings and highlight management interface

### Storage System
- **chrome.storage.local**: Stores highlights and drawings per URL/domain
- **Efficient Format**: Minimal JSON structure with robust anchoring
- **Quota Management**: Automatic cleanup and usage monitoring

### Anchoring System
- **CSS Selectors**: Unique element identification using ID, class, and nth-child
- **TextQuote**: Prefix/exact/suffix text matching for reliability
- **Fallback Strategies**: Multiple approaches for element location
- **Multi-element Support**: Handles selections spanning multiple DOM elements

### Performance Considerations
- **Debounced Reapply**: Prevents excessive DOM manipulation
- **MutationObserver**: Efficiently detects dynamic content changes
- **Lazy Loading**: Scripts loaded only when needed
- **Memory Management**: Proper cleanup of event listeners and observers

## Privacy & Security

**No data leaves your device.** This extension:
- Uses only `chrome.storage.local` for data persistence
- Makes no network requests
- Collects no analytics or telemetry
- Requires minimal permissions: `storage`, `activeTab`, `scripting`, `contextMenus`

## File Structure

```
sticky-highlights/
├── manifest.json              # Extension configuration
├── background/
│   └── service.js            # Background service worker
├── content/
│   ├── highlighter.js        # Main content script
│   └── styles.css            # Highlight and overlay styles
├── popup/
│   ├── popup.html            # Popup interface
│   └── popup.js              # Popup logic
├── lib/
│   ├── anchor.js             # Text anchoring utilities
│   └── storage.js            # Storage wrapper
└── assets/
    └── icons/                # Extension icons
```

## Development

### Local Development
1. **Make changes** to the code
2. **Reload extension** in `chrome://extensions/`
3. **Test on any webpage**

### Debugging
- **Content Script**: Check browser console for logs
- **Background**: Use Chrome DevTools for service worker
- **Popup**: Right-click popup and inspect element

### Building for Production
1. **Replace placeholder icons** with actual PNG files
2. **Test thoroughly** on various websites
3. **Create ZIP file** for Chrome Web Store submission

## Known Limitations

### Technical Limitations
- **Dynamic Content**: May not work perfectly on heavily dynamic sites (SPAs)
- **CSS Conflicts**: Some sites may override highlight styles
- **Storage Quota**: Limited to 5MB per extension
- **Cross-frame**: Highlights don't work across iframes

### Browser Limitations
- **Manifest V3**: Requires Chrome 88+
- **Permissions**: Requires user approval for storage access
- **Content Security Policy**: Some sites may block script injection

## Troubleshooting

### Common Issues
1. **Highlights not appearing**: Check if highlight mode is enabled
2. **Highlights not persisting**: Verify storage permissions
3. **Drawing not working**: Ensure drawing mode is activated
4. **Popup not loading**: Check for JavaScript errors in console

### Performance Issues
- **Slow highlighting**: Reduce number of highlights per page
- **High memory usage**: Clear old highlights regularly
- **Storage full**: Use domain scope instead of URL scope

## Future Enhancements

### Planned Features
- **Sync Storage**: Cross-device highlight synchronization
- **Export/Import**: Backup and restore highlights
- **Advanced Anchoring**: Machine learning-based text matching
- **Collaboration**: Share highlights with other users
- **Search**: Find highlights across all pages
- **Categories**: Organize highlights with tags

### Technical Improvements
- **WebAssembly**: Faster text processing
- **Service Worker**: Background highlight processing
- **IndexedDB**: Larger storage capacity
- **Web Components**: Modern UI framework

## Contributing

1. **Fork the repository**
2. **Create a feature branch**
3. **Make your changes**
4. **Test thoroughly**
5. **Submit a pull request**

## License

MIT License - see LICENSE file for details.

## Support

For issues and feature requests, please create an issue in the repository.

---

**Note**: This extension is designed for personal use and respects user privacy. All data is stored locally and never transmitted to external servers.
