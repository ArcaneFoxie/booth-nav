export interface BoothPageJson {
  id: number;
  name: string;
  description: string;
  factory_description: string | null;
  is_adult: boolean;
  is_buyee_possible: boolean;
  is_end_of_sale: boolean;
  is_placeholder: boolean;
  is_sold_out: boolean;
  published_at: string;
  price: string;
  shipping_info: string;
  url: string;
  wish_list_url: string;
  wish_lists_count: number;
  wished: boolean;
  category: {
    id: number;
    name: string;
    parent: {
      name: string;
      url: string;
    } | null;
    url: string;
  };
  images: Array<{
    caption: string | null;
    original: string;
    resized: string;
  }>;
  tags: Array<{
    name: string;
    url: string;
  }>;
  shop: {
    name: string;
    subdomain: string;
    thumbnail_url: string;
    url: string;
    verified: boolean;
  };
  variations?: Array<{
    id: number;
    name: string | null;
    price: number;
    status: string;
    type: string;
  }>;
}

export interface BoothAsset {
  id: number;
  name: string;
  description: string;
  category: string;
  categoryId: number;
  tags: string[];
  price: string;
  shop: string;
  shopUrl: string;
  images: string[];
  thumbnailPath: string;
  folderPath: string;
  url: string;
  compatibleAvatars?: number[];  // Items compatible with this avatar
  compatibleClothing?: number[];  // Clothing compatible with this avatar
  compatibleTextures?: number[];  // Textures compatible with this avatar
  compatibleOther?: number[];  // Other items compatible with this
  compatibleWith?: number[];  // Items this is compatible with (for clothing/textures)
  type: 'avatar' | 'clothing' | 'world' | 'worldAsset' | 'texture' | 'other';
  isNSFW?: boolean;  // NSFW content flag
}

export interface ScanResult {
  avatars: BoothAsset[];
  clothing: BoothAsset[];
  worlds: BoothAsset[];
  worldAssets: BoothAsset[];
  textures: BoothAsset[];
  other: BoothAsset[];
  total: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

