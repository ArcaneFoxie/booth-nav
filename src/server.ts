import express, { Request, Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { spawn } from 'child_process';
import { scanDirectory } from './scanner';
import { parseBoothAsset } from './parser';
import { matchCompatibility } from './matcher';
import { ScanResult, ApiResponse, BoothAsset } from './types';

// Type definition for pkg
declare global {
  namespace NodeJS {
    interface Process {
      pkg?: {
        entrypoint?: string;
      };
    }
  }
}

const app = express();
const PORT = process.env.PORT || 8765;

// Ensure __dirname is available (for TypeScript compilation and pkg executable)
// When packaged with pkg, use process.pkg.entrypoint to get the executable path
const currentDir = typeof __dirname !== 'undefined' 
  ? __dirname 
  : (process.pkg 
    ? path.dirname(process.pkg.entrypoint || process.execPath)
    : path.dirname(require.main?.filename || process.cwd()));

// Cache for asset data to avoid re-scanning
const assetCache = new Map<string, { assets: Map<number, { json: any; folderPath: string }>; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Middleware
app.use(express.json());
app.use(express.static(path.join(currentDir, '../public')));

// Cache middleware for images
app.use('/api/assets/:id/thumbnail', (req: Request, res: Response, next: express.NextFunction) => {
  res.set('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
  next();
});

// CORS for local development
app.use((req: Request, res: Response, next: express.NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// API endpoint to scan directory
app.get('/api/scan', async (req: Request, res: Response) => {
  try {
    const directoryPath = req.query.path as string;
    
    if (!directoryPath) {
      return res.status(400).json({
        success: false,
        error: 'Directory path is required'
      } as ApiResponse<null>);
    }

    // Scan directory and cache results
    const assetsMap = await getCachedAssets(directoryPath);
    
    // Parse and categorize assets
    const avatars: BoothAsset[] = [];
    const clothing: BoothAsset[] = [];
    const worlds: BoothAsset[] = [];
    const worldAssets: BoothAsset[] = [];
    const textures: BoothAsset[] = [];
    const other: BoothAsset[] = [];

    const parseErrors: Array<{ id: number; folder: string; error: string }> = [];
    
    for (const [id, { json, folderPath }] of assetsMap) {
      try {
        const asset = parseBoothAsset(json, folderPath);
        
        switch (asset.type) {
          case 'avatar':
            avatars.push(asset);
            break;
          case 'clothing':
            clothing.push(asset);
            break;
          case 'world':
            worlds.push(asset);
            break;
          case 'worldAsset':
            worldAssets.push(asset);
            break;
          case 'texture':
            textures.push(asset);
            break;
          default:
            other.push(asset);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const folderName = path.basename(folderPath);
        parseErrors.push({ id, folder: folderName, error: errorMessage });
        console.error(`Error parsing asset ${id} (${folderName}):`, error);
      }
    }
    
    if (parseErrors.length > 0) {
      console.log(`\n=== Parse Errors ===`);
      console.log(`Failed to parse ${parseErrors.length} asset(s):`);
      parseErrors.forEach(({ id, folder, error }) => {
        console.log(`  - ID ${id} (${folder}): ${error}`);
      });
      console.log(`===================\n`);
    }

    // Match all items to create compatibility relationships
    const { avatars: matchedAvatars, clothing: matchedClothing, textures: matchedTextures, other: matchedOther, referencedAvatarIds } = matchCompatibility(avatars, clothing, textures, other);

    const result: ScanResult = {
      avatars: matchedAvatars,
      clothing: matchedClothing,
      worlds,
      worldAssets,
      textures: matchedTextures,
      other: matchedOther,
      total: avatars.length + clothing.length + worlds.length + worldAssets.length + textures.length + other.length
    };

    res.json({
      success: true,
      data: result
    } as ApiResponse<ScanResult>);
  } catch (error) {
    console.error('Scan error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

// API endpoint to get asset details
app.get('/api/assets/:id', async (req: Request, res: Response) => {
  try {
    const assetId = parseInt(req.params.id, 10);
    const directoryPath = req.query.directoryPath as string;
    
    if (!directoryPath) {
      return res.status(400).json({
        success: false,
        error: 'Directory path is required'
      } as ApiResponse<null>);
    }

    // Use cached assets instead of re-scanning
    const assetsMap = await getCachedAssets(directoryPath);
    const assetData = assetsMap.get(assetId);
    
    if (!assetData) {
      return res.status(404).json({
        success: false,
        error: 'Asset not found'
      } as ApiResponse<null>);
    }

    const asset = parseBoothAsset(assetData.json, assetData.folderPath);
    
    res.json({
      success: true,
      data: asset
    } as ApiResponse<BoothAsset>);
  } catch (error) {
    console.error('Asset fetch error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

// Get or cache asset data
async function getCachedAssets(directoryPath: string): Promise<Map<number, { json: any; folderPath: string }>> {
  const cached = assetCache.get(directoryPath);
  const now = Date.now();
  
  if (cached && (now - cached.timestamp) < CACHE_TTL) {
    return cached.assets;
  }
  
  const assets = await scanDirectory(directoryPath);
  assetCache.set(directoryPath, { assets, timestamp: now });
  return assets;
}

// API endpoint to serve thumbnail images (optimized with caching)
app.get('/api/assets/:id/thumbnail', async (req: Request, res: Response) => {
  try {
    const assetId = parseInt(req.params.id, 10);
    const directoryPath = req.query.directoryPath as string;
    
    if (!directoryPath) {
      return res.status(400).send('Directory path is required');
    }

    // Use cached assets instead of re-scanning
    const assetsMap = await getCachedAssets(directoryPath);
    const assetData = assetsMap.get(assetId);
    
    if (!assetData) {
      return res.status(404).send('Asset not found');
    }

    const asset = parseBoothAsset(assetData.json, assetData.folderPath);
    
    if (!asset.thumbnailPath) {
      return res.status(404).send('Thumbnail not found');
    }

    // Check if it's a local file or URL
    if (asset.thumbnailPath.startsWith('http')) {
      // Redirect to external URL
      return res.redirect(asset.thumbnailPath);
    }

    // Check if file exists before serving
    if (!fs.existsSync(asset.thumbnailPath)) {
      return res.status(404).send('Thumbnail file not found');
    }

    // Serve local file directly with proper headers
    res.setHeader('Content-Type', 'image/jpeg');
    res.sendFile(path.resolve(asset.thumbnailPath), {
      maxAge: 3600000, // 1 hour cache
      etag: true,
      lastModified: true
    });
  } catch (error) {
    console.error('Thumbnail error:', error);
    res.status(500).send('Error serving thumbnail');
  }
});

// API endpoint to serve images directly (for gallery) - optimized
app.get('/api/assets/:id/images/:imageIndex', async (req: Request, res: Response) => {
  try {
    const assetId = parseInt(req.params.id, 10);
    const imageIndex = parseInt(req.params.imageIndex, 10);
    const directoryPath = req.query.directoryPath as string;
    
    if (!directoryPath) {
      return res.status(400).send('Directory path is required');
    }

    // Use cached assets
    const assetsMap = await getCachedAssets(directoryPath);
    const assetData = assetsMap.get(assetId);
    
    if (!assetData) {
      return res.status(404).send('Asset not found');
    }

    const asset = parseBoothAsset(assetData.json, assetData.folderPath);
    
    if (!asset.images || imageIndex >= asset.images.length || imageIndex < 0) {
      return res.status(404).send('Image not found');
    }

    const imageUrl = asset.images[imageIndex];
    
    // If it's a URL, redirect to it (external Booth image)
    if (imageUrl.startsWith('http')) {
      res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache external images for 1 day
      return res.redirect(imageUrl);
    }

    // Try to find local file matching the image
    try {
      const imageId = imageUrl.split('/').pop()?.split('_')[0] || '';
      const imageFiles = fs.readdirSync(assetData.folderPath).filter((file: string) => 
        file.endsWith('_base_resized.jpg')
      );
      
      // Try exact match first, then any matching file
      let matchingFile = imageFiles.find((file: string) => 
        file.includes(imageId)
      );
      
      if (!matchingFile && imageFiles.length > imageIndex) {
        // Fallback to index-based matching
        matchingFile = imageFiles[imageIndex];
      }
      
      if (matchingFile) {
        const localPath = path.join(assetData.folderPath, matchingFile);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600'); // 1 hour cache
        return res.sendFile(path.resolve(localPath), {
          maxAge: 3600000,
          etag: true,
          lastModified: true
        });
      }
    } catch (err) {
      // If local file lookup fails, fall through to URL redirect
    }

    // Fallback: redirect to original URL
    if (imageUrl.startsWith('http')) {
      return res.redirect(imageUrl);
    }

    return res.status(404).send('Image file not found');
  } catch (error) {
    console.error('Image serve error:', error);
    res.status(500).send('Error serving image');
  }
});

// API endpoint to open asset folder in file explorer
app.post('/api/assets/:id/open-folder', async (req: Request, res: Response) => {
  try {
    const assetId = parseInt(req.params.id, 10);
    const directoryPath = req.query.directoryPath as string;
    
    if (!directoryPath) {
      return res.status(400).json({
        success: false,
        error: 'Directory path is required'
      } as ApiResponse<null>);
    }

    // Use cached assets
    const assetsMap = await getCachedAssets(directoryPath);
    const assetData = assetsMap.get(assetId);
    
    if (!assetData) {
      return res.status(404).json({
        success: false,
        error: 'Asset not found'
      } as ApiResponse<null>);
    }

    const folderPath = assetData.folderPath;
    
    if (!fs.existsSync(folderPath)) {
      return res.status(404).json({
        success: false,
        error: 'Folder not found'
      } as ApiResponse<null>);
    }

    // Open folder in file explorer based on OS
    // Use spawn with detached process to avoid error reporting issues
    const platform = process.platform;
    let command: string;
    let args: string[];

    if (platform === 'win32') {
      // Windows - explorer doesn't need quotes in args
      command = 'explorer';
      args = [folderPath];
    } else if (platform === 'darwin') {
      // macOS
      command = 'open';
      args = [folderPath];
    } else {
      // Linux and others
      command = 'xdg-open';
      args = [folderPath];
    }

    // Spawn detached process - this won't report errors for explorer
    const child = spawn(command, args, {
      detached: true,
      stdio: 'ignore'
    });
    
    // Unref to allow parent process to exit independently
    child.unref();
    
    // Return success immediately - explorer commands are fire-and-forget
    res.json({
      success: true,
      data: { message: 'Folder opened successfully' }
    } as ApiResponse<{ message: string }>);
  } catch (error) {
    console.error('Open folder error:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    } as ApiResponse<null>);
  }
});

// Serve index.html for all other routes (SPA support)
app.get('*', (req: Request, res: Response) => {
  const indexPath = process.pkg
    ? path.join(path.dirname(process.execPath), 'public', 'index.html')
    : path.join(currentDir, '../public/index.html');
  res.sendFile(indexPath);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  
  // Open browser automatically
  const url = `http://localhost:${PORT}`;
  const platform = process.platform;
  let command: string;
  let args: string[];

  if (platform === 'win32') {
    // Windows
    command = 'cmd';
    args = ['/c', 'start', '', url];
  } else if (platform === 'darwin') {
    // macOS
    command = 'open';
    args = [url];
  } else {
    // Linux and others
    command = 'xdg-open';
    args = [url];
  }

  // Spawn detached process to open browser
  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore'
  });
  
  child.unref();
});

