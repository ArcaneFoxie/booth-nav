import * as fs from 'fs';
import * as path from 'path';
import { BoothPageJson, BoothAsset } from './types';

export function parseBoothAsset(
  json: BoothPageJson,
  folderPath: string
): BoothAsset {
  // Extract tags first (needed for categorization)
  const tags = json.tags.map(tag => tag.name);
  const tagsLower = tags.map(tag => tag.toLowerCase());
  
  // Determine asset type based on category, name, description, and tags
  let type: 'avatar' | 'clothing' | 'world' | 'worldAsset' | 'texture' | 'other' = 'other';
  const categoryName = json.category.name.toLowerCase();
  const parentCategoryName = json.category.parent?.name.toLowerCase() || '';
  const name = json.name.toLowerCase();
  const description = (json.description || '').toLowerCase();
  
  // Check for texture/material indicators first (these override category)
  // Be more specific - look for patterns that indicate it IS a texture, not just mentions textures
  const textureNamePatterns = [
    /テクスチャ/i,
    /texture/i,
    /マテリアル/i,
    /material/i
  ];
  
  // Check if name suggests it's a texture (more reliable than description)
  const nameIsTexture = textureNamePatterns.some(pattern => pattern.test(name));
  
  // Check description for texture patterns, but exclude model specifications
  // Look for patterns that indicate it IS a texture product, not just mentions of texture files
  const textureDescPatterns = [
    /テクスチャ(?:用|専用|for|対応|です|です。)/i,
    /texture(?:用|専用|for|対応|です|です。)/i,
    /マテリアル(?:用|専用|for|対応|です|です。)/i,
    /material(?:用|専用|for|対応|です|です。)/i,
    /(?:^|[\s\n])テクスチャ(?:$|[\s\n。、])/i,
    /(?:^|[\s\n])texture(?:$|[\s\n。、])/i
  ];
  
  // Exclude common phrases that mention textures but aren't texture products
  // These are typically file listings or model specifications
  const excludePatterns = [
    /テクスチャー数/i,
    /テクスチャ数/i,
    /texture count/i,
    /number of textures/i,
    /png\/psd\s*テクスチャ/i,
    /psd\s*テクスチャ/i,
    /png\s*テクスチャ/i,
    /テクスチャファイル/i,
    /texture file/i,
    /テクスチャデータ/i,
    /texture data/i,
    /\.(?:png|psd|jpg|jpeg)\s*テクスチャ/i,
    /テクスチャ\s*\.(?:png|psd|jpg|jpeg)/i,
    /(?:png|psd|jpg|jpeg)\s*[\/・]\s*テクスチャ/i,
    /テクスチャ\s*[\/・]\s*(?:png|psd|jpg|jpeg)/i,
    /商品内容/i,  // "商品内容" (product contents) often lists texture files
    /《商品内容》/i,
    /商品内容：/i
  ];
  
  const descriptionIsTexture = textureDescPatterns.some(pattern => pattern.test(description)) &&
    !excludePatterns.some(pattern => pattern.test(description));
  
  // Check tags for texture indicators, but exclude tags that mention textures as included content
  const textureTagPatterns = [
    /^texture$/i,
    /^テクスチャ$/i,
    /^material$/i,
    /^マテリアル$/i,
    /texture(?:用|専用|for|対応)/i,
    /テクスチャ(?:用|専用|for|対応)/i
  ];
  
  // Exclude tags that mention textures as part of content (like "textures for 3D model")
  const excludeTextureTags = [
    /textures?\s+for/i,
    /テクスチャ.*for/i,
    /textures?\s+included/i,
    /included\s+textures?/i
  ];
  
  const tagsAreTexture = tagsLower.some(tag => 
    textureTagPatterns.some(pattern => pattern.test(tag)) &&
    !excludeTextureTags.some(pattern => pattern.test(tag))
  );
  
  const isTexture = nameIsTexture || descriptionIsTexture || tagsAreTexture;
  
  // Check for source materials category
  const isSourceMaterial = parentCategoryName.includes('source material') || 
                           categoryName.includes('material') ||
                           categoryName.includes('texture');
  
  // Check for world/environment category first (before texture check, as worlds can include textures)
  const isWorld = categoryName.includes('world') || 
                  categoryName.includes('ワールド') ||
                  categoryName.includes('environment') ||
                  categoryName.includes('environments');
  
  // Check for world assets (props, scripts, utilities for worlds)
  // Exclude avatar gimmicks/systems - these are avatar accessories, not world assets
  const isAvatarGimmick = name.includes('アバターギミック') || 
                          name.includes('avatar gimmick') ||
                          name.includes('avatar system') ||
                          description.includes('アバターギミック') ||
                          description.includes('avatar gimmick') ||
                          description.includes('avatar system');
  
  // Only match "3D Props" category if it's NOT an avatar gimmick/system
  const isWorldAssetCategory = (categoryName.includes('3d props') || 
                                categoryName.includes('game-related items')) &&
                               !isAvatarGimmick;
  
  // Specific world asset keywords (not just generic VRChat/prefab/script)
  const worldAssetKeywords = [
    'ワールドギミック', 'world gimmick', 'world script', 'world tool', 'world prop',
    'udon script', 'udonsharp', 'world asset', 'for vrchat world', 'for your world',
    'world utility', 'world prefab'
  ];
  
  const isWorldAssetKeyword = worldAssetKeywords.some(keyword => 
    name.includes(keyword) || 
    description.includes(keyword) ||
    tagsLower.some(tag => tag.includes(keyword))
  );
  
  const isWorldAsset = isWorldAssetCategory || isWorldAssetKeyword;
  
  // Prioritize category-based classification first
  if (categoryName === '3d clothing' || categoryName.includes('clothing')) {
    // Clothing category takes priority
    type = 'clothing';
  } else if (categoryName === '3d characters' || categoryName.includes('character')) {
    // Avatar category (unless it's clearly a texture/material)
    if (!isTexture) {
      type = 'avatar';
    }
  } else if (isWorld && !isTexture) {
    // Worlds go to "world" category (unless it's actually a texture product)
    type = 'world';
  } else if (isTexture || isSourceMaterial) {
    // Textures and materials go to "texture" category
    type = 'texture';
  } else if (isWorldAsset && !isTexture) {
    // World assets (props, scripts, utilities) go to "worldAsset" category
    // Only if not already classified by category
    type = 'worldAsset';
  }

  // Find thumbnail image - use first image from JSON (Booth's default/main image)
  let thumbnailPath = '';
  if (json.images && json.images.length > 0) {
    // Use the first image from JSON as it's the main/default thumbnail on Booth
    // Try to find matching local file first
    const firstImageUrl = json.images[0].original;
    const imageId = firstImageUrl.split('/').pop()?.split('_')[0] || '';
    
    try {
      const imageFiles = fs.readdirSync(folderPath).filter((file: string) => 
        file.endsWith('_base_resized.jpg')
      );
      
      // Try to find exact match by image ID
      const matchingFile = imageFiles.find((file: string) => 
        file.includes(imageId)
      );
      
      if (matchingFile) {
        thumbnailPath = path.join(folderPath, matchingFile);
      } else if (imageFiles.length > 0) {
        // Fallback to first local image
        thumbnailPath = path.join(folderPath, imageFiles[0]);
      } else {
        // Use URL from JSON
        thumbnailPath = firstImageUrl;
      }
    } catch {
      // If folder read fails, use URL from JSON
      thumbnailPath = firstImageUrl;
    }
  }

  // Extract image paths
  const images = json.images.map(img => img.original);

      return {
        id: json.id,
        name: json.name,
        description: json.description || '',
        category: json.category.name,
        categoryId: json.category.id,
        tags,
        price: json.price,
        shop: json.shop.name,
        shopUrl: json.shop.url,
        images,
        thumbnailPath,
        folderPath,
        url: json.url,
        type,
        isNSFW: json.is_adult || false
      };
}

