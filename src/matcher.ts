import { BoothAsset } from './types';

/**
 * Extracts Booth item IDs from a description string.
 * Looks for patterns like:
 * - https://booth.pm/ja/items/5058077
 * - https://booth.pm/items/3681787
 * - https://komado.booth.pm/items/5354471
 */
export function extractBoothIds(description: string): number[] {
  const ids: number[] = [];
  
  // Pattern 1: booth.pm/[lang]/items/ID or booth.pm/items/ID
  // Matches: https://booth.pm/ko/items/3659436 or https://booth.pm/items/3659436
  const pattern1 = /booth\.pm\/(?:[^\/]*\/)?items\/(\d+)/gi;
  let match;
  
  // Reset regex lastIndex to ensure we search from the beginning
  pattern1.lastIndex = 0;
  while ((match = pattern1.exec(description)) !== null) {
    const id = parseInt(match[1], 10);
    if (!isNaN(id) && !ids.includes(id)) {
      ids.push(id);
    }
  }
  
  // Pattern 2: subdomain.booth.pm/items/ID
  // Matches: https://komado.booth.pm/items/5354471
  const pattern2 = /[a-zA-Z0-9-]+\.booth\.pm\/items\/(\d+)/gi;
  pattern2.lastIndex = 0;
  while ((match = pattern2.exec(description)) !== null) {
    const id = parseInt(match[1], 10);
    if (!isNaN(id) && !ids.includes(id)) {
      ids.push(id);
    }
  }
  
  return ids;
}

/**
 * Matches all items to compatible avatars and creates bidirectional relationships.
 */
export function matchCompatibility(
  avatars: BoothAsset[],
  clothing: BoothAsset[],
  textures: BoothAsset[],
  other: BoothAsset[]
): { avatars: BoothAsset[]; clothing: BoothAsset[]; textures: BoothAsset[]; other: BoothAsset[]; referencedAvatarIds: Set<number> } {
  // Create a map of all asset IDs for quick lookup
  const allAssetsMap = new Map<number, BoothAsset>();
  const referencedAvatarIds = new Set<number>();
  
  // Initialize compatible arrays
  avatars.forEach(avatar => {
    allAssetsMap.set(avatar.id, avatar);
    avatar.compatibleClothing = [];
    avatar.compatibleTextures = [];
    avatar.compatibleOther = [];
  });
  
  clothing.forEach(item => {
    allAssetsMap.set(item.id, item);
    item.compatibleAvatars = [];
    item.compatibleWith = [];
  });
  
  textures.forEach(item => {
    allAssetsMap.set(item.id, item);
    item.compatibleAvatars = [];
    item.compatibleWith = [];
  });
  
  other.forEach(item => {
    allAssetsMap.set(item.id, item);
    item.compatibleAvatars = [];
    item.compatibleWith = [];
  });

  // Process clothing items - match to any compatible assets (primarily avatars)
  clothing.forEach(item => {
    const compatibleIds = extractBoothIds(item.description);
    
    compatibleIds.forEach(assetId => {
      const targetAsset = allAssetsMap.get(assetId);
      if (targetAsset) {
        // Match to avatars (check all categories in case avatar is miscategorized)
        if (targetAsset.type === 'avatar') {
          if (!item.compatibleAvatars!.includes(assetId)) {
            item.compatibleAvatars!.push(assetId);
          }
          if (!item.compatibleWith!.includes(assetId)) {
            item.compatibleWith!.push(assetId);
          }
          if (!targetAsset.compatibleClothing!.includes(item.id)) {
            targetAsset.compatibleClothing!.push(item.id);
          }
        } else if (targetAsset.type === 'other') {
          // Sometimes avatars are miscategorized as "other" - check if it's actually an avatar
          const name = targetAsset.name.toLowerCase();
          const desc = targetAsset.description.toLowerCase();
          const isLikelyAvatar = name.includes('model') || name.includes('モデル') || 
                                 name.includes('avatar') || name.includes('アバター') ||
                                 desc.includes('3d model') || desc.includes('3dモデル');
          
          if (isLikelyAvatar) {
            // Treat as avatar even if miscategorized
            if (!item.compatibleAvatars!.includes(assetId)) {
              item.compatibleAvatars!.push(assetId);
            }
            if (!item.compatibleWith!.includes(assetId)) {
              item.compatibleWith!.push(assetId);
            }
            if (!targetAsset.compatibleClothing) {
              targetAsset.compatibleClothing = [];
            }
            if (!targetAsset.compatibleClothing.includes(item.id)) {
              targetAsset.compatibleClothing.push(item.id);
            }
          }
        }
      }
      // Note: Even if target asset isn't in collection, we still record the reference
      // This allows showing "references avatar X" even if not owned
    });
  });

  // Process other items (textures, accessories, etc.) - match to avatars
  other.forEach(item => {
    const compatibleIds = extractBoothIds(item.description);
    
    compatibleIds.forEach(assetId => {
      const targetAsset = allAssetsMap.get(assetId);
      if (targetAsset) {
        if (targetAsset.type === 'avatar') {
          item.compatibleAvatars!.push(assetId);
          item.compatibleWith!.push(assetId);
          // Check if it's likely a texture
          const name = item.name.toLowerCase();
          const desc = item.description.toLowerCase();
          if (name.includes('texture') || name.includes('テクスチャ') || 
              desc.includes('texture') || desc.includes('テクスチャ')) {
            targetAsset.compatibleTextures!.push(item.id);
          } else {
            targetAsset.compatibleOther!.push(item.id);
          }
        }
      }
    });
  });

  return { avatars, clothing, textures, other, referencedAvatarIds };
}

