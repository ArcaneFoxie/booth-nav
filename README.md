# Booth Asset Viewer

A local TypeScript web application for viewing, organizing, and managing your Booth.pm assets. Automatically categorizes assets (avatars, clothing, worlds, textures, world assets), matches clothing-to-avatar compatibility, and provides a modern web interface for browsing your collection.

<p float="left">
  <img width="300" alt="image" src="https://github.com/user-attachments/assets/311f7f39-5ed7-4735-924c-6da0818b7944" />
  <img width="300" alt="image" src="https://github.com/user-attachments/assets/2c49182c-7601-4ddb-9107-7c4220a6afb6" />
  <img width="300" alt="image" src="https://github.com/user-attachments/assets/6238c939-797c-406c-9d5f-9cee5379ce9e" />
</p>

## Features

- **Automatic Categorization**: Automatically categorizes assets into:
  - 👤 Avatars
  - 👕 Clothing
  - 🌍 Worlds
  - 🛠️ World Assets
  - 🎨 Textures & Materials
  - 📁 Other

- **Smart Compatibility Matching**: Automatically detects and displays clothing, textures, and other items compatible with each avatar

- **Search & Filtering**:
  - Full-text search across asset names, descriptions, and tags
  - Filter by shop
  - Tag-based filtering
  - NSFW content toggle

- **Organization Tools**:
  - ⭐ Favorites system
  - 🚫 Hide items you don't want to see
  - 🕒 Recently viewed assets (last 10)
  - Sort by name, price, shop, or date

- **Statistics Dashboard**: View collection statistics including total assets, total value, unique shops, and favorites count

- **Modern UI**: Responsive design with thumbnail galleries, image viewers, and detailed asset information

- **URL Navigation**: Bookmarkable URLs for easy sharing and navigation

- **Single Executable**: Can be compiled into a standalone executable for easy distribution

## Expected Input Structure

The application expects a directory containing Booth asset folders. Each asset should be in its own subdirectory with the following structure:

### Required Files

Each asset folder must contain **one** of the following files:

1. **`_BoothPage.json`** (Preferred format)
   - Standard JSON format containing complete asset metadata
   - Includes item ID, name, description, price, images, tags, shop information, etc.

2. **`_BoothInnerHtmlList.json`** (Alternative format)
   - Contains HTML snippets that can be parsed for basic asset information
   - Less complete than `_BoothPage.json` but still supported

### Folder Structure Example

```
Your Booth Assets Directory/
├── 2554585/                    # Asset folder (typically named by item ID)
│   ├── _BoothPage.json         # Required: Asset metadata
│   ├── 2554585_base_resized.jpg # Optional: Thumbnail image
│   ├── 2554585_1_base_resized.jpg # Optional: Additional images
│   └── ...                      # Other asset files
│
├── 6538026/
│   ├── _BoothPage.json
│   └── ...
│
└── 3922731/
    ├── _BoothPage.json
    └── ...
```

### File Naming Conventions

- **Asset folders**: Typically named with the Booth item ID (numeric), but any folder name is acceptable
- **Image files**: The application looks for files matching the pattern `*_base_resized.jpg` for thumbnails and gallery images
- **JSON files**: Must be named exactly `_BoothPage.json` or `_BoothInnerHtmlList.json`

### What Gets Scanned

- The application scans all **direct subdirectories** of the specified path
- Each subdirectory is treated as a separate asset
- Folders without the required JSON files will be skipped (with error logging)
- The scan process will report:
  - Total folders found
  - Successfully processed assets
  - Failed folders with reasons

### Supported Asset Types

The application automatically categorizes assets based on:
- Booth category information
- Asset name and description
- Tags
- Keywords in Japanese and English

## Installation

### Prerequisites

- **Node.js** 18 or higher
- **npm** (comes with Node.js)

### Setup

1. Clone or download this repository

2. Install dependencies:
```bash
npm install
```

3. Build the TypeScript code:
```bash
npm run build
```

4. Start the server:
```bash
npm start
```

5. Open your browser to `http://localhost:8765` (the browser should open automatically)

6. Enter the path to your Booth assets directory in the input field and click "Scan Directory"

### Development Mode

For development with hot reload:
```bash
npm run dev
```

This uses `nodemon` to automatically restart the server when files change.

## Usage

### First Time Setup

1. Start the application (see Installation above)
2. Enter the full path to your Booth assets directory
   - **Windows**: `C:\Users\YourName\Downloads\Paid Booth Assets`
   - **macOS/Linux**: `/Users/YourName/Downloads/Paid Booth Assets`
3. Click "Scan Directory"
4. Wait for the scan to complete (progress is shown in the console)
5. Browse your assets!

### Navigation

- **Sidebar**: Navigate between categories (All Assets, Avatars, Clothing, etc.)
- **Search Bar**: Type to search across all asset fields
- **Sort Dropdown**: Sort assets by name, price, shop, or date
- **Shop Filter**: Filter assets by shop name
- **NSFW Toggle**: Show or hide NSFW content

### Asset Actions

- **Click an asset card**: View detailed information, images, and compatibility
- **⭐ Favorite button**: Mark assets as favorites (persists in browser storage)
- **🚫 Hide button**: Hide assets from view (can be viewed in "Hidden" category)
- **📁 Open in Explorer**: Open the asset folder in your file manager
- **Tag chips**: Click tags to filter by that tag

### Keyboard Shortcuts

- **Arrow Keys** (in asset detail modal): Navigate between images in the gallery
- **Escape**: Close the asset detail modal

### Data Persistence

The following data is stored in your browser's localStorage:
- Favorites list
- Hidden items list
- Recently viewed assets
- Last used directory path

## Building Executables

This project can be compiled into a single executable file (SEA - Single Executable Application) for easy distribution. The executable is self-contained and doesn't require Node.js to run.

### Prerequisites

- Node.js 18 or higher
- npm

### Build Commands

**Build for all platforms** (Windows, macOS, Linux):
```bash
npm run build:exe:all
```

**Build for specific platforms**:
```bash
# Windows only
npm run build:exe:win

# macOS only
npm run build:exe:mac

# Linux only
npm run build:exe:linux
```

**Build for current platform**:
```bash
npm run build:exe
```

### Output

Executables will be created in the `dist/executables/` directory:
- **Windows**: `booth-nav.exe`
- **macOS**: `booth-nav` (or `booth-nav-macos`)
- **Linux**: `booth-nav` (or `booth-nav-linux`)

### Running the Executable

1. Run the executable file
2. The web server will start automatically on port 8765
3. Your default browser should open to `http://localhost:8765`
4. If the browser doesn't open automatically, navigate to `http://localhost:8765` manually

**Note**: The executable is completely self-contained. You don't need Node.js, npm, or any other dependencies installed to run it.

### Port Configuration

The default port is **8765**. You can change it by setting the `PORT` environment variable:
```bash
# Windows (PowerShell)
$env:PORT=9000; .\booth-nav.exe

# macOS/Linux
PORT=9000 ./booth-nav
```

## Technical Details

### Architecture

- **Backend**: Node.js with Express.js
- **Frontend**: Vanilla JavaScript (no frameworks)
- **Language**: TypeScript (compiled to JavaScript)
- **Packaging**: pkg for creating executables

### API Endpoints

- `GET /api/scan?path=<directory>` - Scan a directory for Booth assets
- `GET /api/assets/:id?directoryPath=<path>` - Get asset details
- `GET /api/assets/:id/thumbnail?directoryPath=<path>` - Get asset thumbnail
- `GET /api/assets/:id/images/:index?directoryPath=<path>` - Get asset image
- `POST /api/assets/:id/open-folder?directoryPath=<path>` - Open asset folder in file manager

### Supported File Formats

- **JSON**: `_BoothPage.json` (standard format)
- **JSON**: `_BoothInnerHtmlList.json` (HTML format, parsed)
- **Images**: JPG files (typically `*_base_resized.jpg`)

### Caching

- Asset data is cached for 5 minutes to improve performance
- Image thumbnails are cached with appropriate HTTP headers
- Browser localStorage is used for user preferences

## Troubleshooting

### Assets Not Showing

- **Check folder structure**: Ensure each asset folder contains `_BoothPage.json` or `_BoothInnerHtmlList.json`
- **Check console output**: The scan process logs errors for folders that couldn't be processed
- **Verify path**: Make sure the directory path is correct and accessible

### Images Not Loading

- **Check file names**: The application looks for `*_base_resized.jpg` files
- **Check file permissions**: Ensure the application has read access to image files
- **Fallback**: If local images aren't found, the application will try to use URLs from the JSON file

### Port Already in Use

If port 8765 is already in use:
- Set the `PORT` environment variable to a different port
- Or stop the application using port 8765

### Executable Not Working

- **Windows**: Make sure you're running the `.exe` file, not a shortcut
- **macOS**: You may need to allow the executable in Security & Privacy settings
- **Linux**: Ensure the file has execute permissions: `chmod +x booth-nav`

### Scan Errors

The application logs detailed error information for folders that fail to process:
- Missing JSON files
- Invalid JSON format
- Missing required fields
- Parse errors

Check the console output for specific error messages.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.
