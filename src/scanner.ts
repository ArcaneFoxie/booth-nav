import * as fs from 'fs';
import * as path from 'path';
import { BoothPageJson } from './types';

/**
 * Parses HTML from _BoothInnerHtmlList.json to extract basic asset information
 */
function parseInnerHtmlToBoothJson(htmlString: string, folderName: string): BoothPageJson | null {
  try {
    // Extract item ID from URL pattern: https://booth.pm/en/items/1216743
    const itemIdMatch = htmlString.match(/booth\.pm\/[^\/]*\/items\/(\d+)/);
    if (!itemIdMatch) {
      return null;
    }
    const id = parseInt(itemIdMatch[1], 10);
    
    // Extract name from: <div class="text-text-default font-bold typography-16...">Name</div>
    const nameMatch = htmlString.match(/text-text-default font-bold[^>]*>([^<]+)</);
    const name = nameMatch ? nameMatch[1].trim() : `Item ${id}`;
    
    // Extract shop name from: <div class="typography-14 text-text-gray600...">Shop Name</div>
    const shopMatch = htmlString.match(/typography-14 text-text-gray600[^>]*>([^<]+)</);
    const shopName = shopMatch ? shopMatch[1].trim() : 'Unknown Shop';
    
    // Extract shop URL from: href="https://shop.booth.pm/"
    const shopUrlMatch = htmlString.match(/href="(https:\/\/[^"]+\.booth\.pm\/)"/);
    const shopUrl = shopUrlMatch ? shopUrlMatch[1] : `https://booth.pm/`;
    const shopSubdomain = shopUrlMatch ? shopUrlMatch[1].match(/https:\/\/([^.]+)\.booth\.pm/)?.[1] || 'unknown' : 'unknown';
    
    // Extract image URL from: src="https://booth.pximg.net/..."
    const imageMatch = htmlString.match(/src="(https:\/\/booth\.pximg\.net\/[^"]+)"/);
    const imageUrl = imageMatch ? imageMatch[1] : '';
    
    // Create minimal BoothPageJson structure
    const boothJson: BoothPageJson = {
      id,
      name,
      description: '',
      factory_description: null,
      is_adult: false,
      is_buyee_possible: false,
      is_end_of_sale: false,
      is_placeholder: false,
      is_sold_out: false,
      published_at: '',
      price: 'N/A',
      shipping_info: '',
      url: `https://booth.pm/items/${id}`,
      wish_list_url: `https://booth.pm/items/${id}/wish_list`,
      wish_lists_count: 0,
      wished: false,
      category: {
        id: 0,
        name: 'Unknown',
        parent: null,
        url: ''
      },
      images: imageUrl ? [{
        caption: null,
        original: imageUrl,
        resized: imageUrl
      }] : [],
      tags: [],
      shop: {
        name: shopName,
        subdomain: shopSubdomain,
        thumbnail_url: '',
        url: shopUrl,
        verified: false
      }
    };
    
    return boothJson;
  } catch (error) {
    console.error(`Error parsing HTML for folder ${folderName}:`, error);
    return null;
  }
}

export async function scanDirectory(directoryPath: string): Promise<Map<number, { json: BoothPageJson; folderPath: string }>> {
  const assets = new Map<number, { json: BoothPageJson; folderPath: string }>();
  const errors: Array<{ folder: string; reason: string }> = [];
  let totalFolders = 0;
  
  if (!fs.existsSync(directoryPath)) {
    throw new Error(`Directory does not exist: ${directoryPath}`);
  }

  const entries = fs.readdirSync(directoryPath, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(directoryPath, entry.name);
    
    if (entry.isDirectory()) {
      totalFolders++;
      // Check if this directory contains a _BoothPage.json file
      const jsonPath = path.join(fullPath, '_BoothPage.json');
      const innerHtmlPath = path.join(fullPath, '_BoothInnerHtmlList.json');
      
      if (fs.existsSync(jsonPath)) {
        // Standard _BoothPage.json format
        try {
          const jsonContent = fs.readFileSync(jsonPath, 'utf-8');
          const jsonData: BoothPageJson = JSON.parse(jsonContent);
          
          if (!jsonData.id) {
            errors.push({ folder: entry.name, reason: 'JSON file missing or invalid ID field' });
            continue;
          }
          
          assets.set(jsonData.id, {
            json: jsonData,
            folderPath: fullPath
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          errors.push({ folder: entry.name, reason: `JSON parse error: ${errorMessage}` });
          console.error(`Error reading ${jsonPath}:`, error);
        }
      } else if (fs.existsSync(innerHtmlPath)) {
        // Alternative _BoothInnerHtmlList.json format (HTML snippets)
        try {
          const htmlContent = fs.readFileSync(innerHtmlPath, 'utf-8');
          const htmlArray: string[] = JSON.parse(htmlContent);
          
          if (htmlArray && htmlArray.length > 0) {
            const htmlString = htmlArray[0];
            const jsonData = parseInnerHtmlToBoothJson(htmlString, entry.name);
            
            if (jsonData && jsonData.id) {
              assets.set(jsonData.id, {
                json: jsonData,
                folderPath: fullPath
              });
            } else {
              errors.push({ folder: entry.name, reason: 'Could not parse HTML format - missing required data' });
            }
          } else {
            errors.push({ folder: entry.name, reason: 'HTML format file is empty or invalid' });
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          errors.push({ folder: entry.name, reason: `HTML format parse error: ${errorMessage}` });
          console.error(`Error reading ${innerHtmlPath}:`, error);
        }
      } else {
        errors.push({ folder: entry.name, reason: 'Missing _BoothPage.json and _BoothInnerHtmlList.json files' });
      }
    }
  }
  
  // Log summary
  console.log(`\n=== Scan Summary ===`);
  console.log(`Total folders found: ${totalFolders}`);
  console.log(`Successfully processed: ${assets.size}`);
  console.log(`Failed to process: ${errors.length}`);
  
  if (errors.length > 0) {
    console.log(`\nFailed folders:`);
    errors.forEach(({ folder, reason }) => {
      console.log(`  - ${folder}: ${reason}`);
    });
  }
  console.log(`===================\n`);
  
  return assets;
}

