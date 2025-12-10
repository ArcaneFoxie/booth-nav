// State management
let allAssets = {
    avatars: [],
    clothing: [],
    worlds: [],
    worldAssets: [],
    textures: [],
    other: []
};
let currentCategory = 'all';
let searchQuery = '';
let activeTags = new Set();
let directoryPath = '';
let showNSFW = false;  // NSFW filter - false means hide NSFW content
let sortBy = 'name-asc';
let shopFilter = '';
let favorites = new Set(JSON.parse(localStorage.getItem('boothFavorites') || '[]'));
let hidden = new Set(JSON.parse(localStorage.getItem('boothHidden') || '[]'));
let recentlyViewed = JSON.parse(localStorage.getItem('boothRecentlyViewed') || '[]');
let currentAssetId = null; // Track currently viewed asset

// DOM elements
const directoryInput = document.getElementById('directoryInput');
const scanButton = document.getElementById('scanButton');
const mainContent = document.getElementById('mainContent');
const loadingIndicator = document.getElementById('loadingIndicator');
const assetGrid = document.getElementById('assetGrid');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const navItems = document.querySelectorAll('.nav-item');
const assetModal = document.getElementById('assetModal');
const modalClose = document.getElementById('modalClose');
const modalBody = document.getElementById('modalBody');
const sortSelect = document.getElementById('sortSelect');
const shopFilterSelect = document.getElementById('shopFilter');
const statsDashboard = document.getElementById('statsDashboard');

// Event listeners
scanButton.addEventListener('click', handleScan);
searchInput.addEventListener('input', handleSearch);
modalClose.addEventListener('click', closeModal);
assetModal.addEventListener('click', (e) => {
    if (e.target === assetModal) closeModal();
});
sortSelect.addEventListener('change', (e) => {
    sortBy = e.target.value;
    updateURL();
    renderAssets();
});
shopFilterSelect.addEventListener('change', (e) => {
    shopFilter = e.target.value;
    updateURL();
    renderAssets();
});

// Keyboard navigation for gallery
document.addEventListener('keydown', (e) => {
    if (assetModal.style.display === 'none' || assetModal.style.display === '') return;
    
    const gallery = document.querySelector('.image-gallery');
    if (!gallery) return;
    
    const assetId = gallery.dataset.assetId;
    if (!assetId) return;
    
    if (e.key === 'ArrowLeft') {
        e.preventDefault();
        changeGalleryImage(parseInt(assetId), -1);
    } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        changeGalleryImage(parseInt(assetId), 1);
    }
});

// Navigation
navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        currentCategory = item.dataset.category;
        updateURL();
        renderAssets();
    });
});

// Scan directory
async function handleScan() {
    directoryPath = directoryInput.value.trim();
    
    if (!directoryPath) {
        alert('Please enter a directory path');
        return;
    }

    // Save directory to localStorage
    localStorage.setItem('boothLastDirectory', directoryPath);

    loadingIndicator.style.display = 'flex';
    mainContent.style.display = 'none';
    assetGrid.innerHTML = '';

    try {
        const response = await fetch(`/api/scan?path=${encodeURIComponent(directoryPath)}`);
        const result = await response.json();

        if (result.success) {
            allAssets = result.data;
            updateCounts();
            renderAssets();
            mainContent.style.display = 'flex';
            
            // Check if URL has an asset ID and open it
            const params = new URLSearchParams(window.location.search);
            const assetId = params.get('asset');
            if (assetId) {
                const assetIdNum = parseInt(assetId, 10);
                if (!isNaN(assetIdNum)) {
                    const allAssetsList = getAllAssetsList();
                    const asset = allAssetsList.find(a => a.id === assetIdNum);
                    if (asset) {
                        currentAssetId = assetIdNum;
                        showAssetDetail(asset);
                    }
                }
            }
        } else {
            alert(`Error: ${result.error}`);
        }
    } catch (error) {
        alert(`Error scanning directory: ${error.message}`);
    } finally {
        loadingIndicator.style.display = 'none';
    }
}

// Update navigation counts
function updateCounts() {
    document.getElementById('countAll').textContent = allAssets.total || 0;
    document.getElementById('countAvatars').textContent = allAssets.avatars?.length || 0;
    document.getElementById('countClothing').textContent = allAssets.clothing?.length || 0;
    document.getElementById('countWorlds').textContent = allAssets.worlds?.length || 0;
    document.getElementById('countWorldAssets').textContent = allAssets.worldAssets?.length || 0;
    document.getElementById('countTextures').textContent = allAssets.textures?.length || 0;
    document.getElementById('countOther').textContent = allAssets.other?.length || 0;
    
    // Update favorites, hidden, and recent counts
    const allAssetsList = getAllAssetsList();
    const favoriteAssets = allAssetsList.filter(a => favorites.has(a.id));
    const hiddenAssets = allAssetsList.filter(a => hidden.has(a.id));
    document.getElementById('countFavorites').textContent = favoriteAssets.length;
    document.getElementById('countHidden').textContent = hiddenAssets.length;
    document.getElementById('countRecent').textContent = recentlyViewed.length;
    
    // Update statistics
    updateStatistics();
    updateShopFilter();
}

// Get all assets as a flat list
function getAllAssetsList() {
    return [
        ...(allAssets.avatars || []),
        ...(allAssets.clothing || []),
        ...(allAssets.worlds || []),
        ...(allAssets.worldAssets || []),
        ...(allAssets.textures || []),
        ...(allAssets.other || [])
    ];
}

// Update shop filter dropdown
function updateShopFilter() {
    const allAssetsList = getAllAssetsList();
    const shops = [...new Set(allAssetsList.map(a => a.shop))].sort();
    
    shopFilterSelect.innerHTML = '<option value="">All Shops</option>';
    shops.forEach(shop => {
        const option = document.createElement('option');
        option.value = shop;
        option.textContent = shop;
        shopFilterSelect.appendChild(option);
    });
    
    if (shopFilter && shops.includes(shopFilter)) {
        shopFilterSelect.value = shopFilter;
    }
}

// Update statistics dashboard
function updateStatistics() {
    const allAssetsList = getAllAssetsList();
    
    // Total assets
    document.getElementById('statTotal').textContent = allAssetsList.length;
    
    // Total value (parse prices)
    let totalValue = 0;
    allAssetsList.forEach(asset => {
        const priceMatch = asset.price.match(/([\d,]+)/);
        if (priceMatch) {
            totalValue += parseInt(priceMatch[1].replace(/,/g, ''), 10);
        }
    });
    document.getElementById('statTotalValue').textContent = `¥${totalValue.toLocaleString()}`;
    
    // Unique shops
    const uniqueShops = new Set(allAssetsList.map(a => a.shop));
    document.getElementById('statShops').textContent = uniqueShops.size;
    
    // Favorites
    document.getElementById('statFavorites').textContent = favorites.size;
    
    // Show stats dashboard only on "all" category
    if (currentCategory === 'all' && allAssetsList.length > 0) {
        statsDashboard.style.display = 'block';
    } else {
        statsDashboard.style.display = 'none';
    }
}

// Get current assets based on category
function getCurrentAssets() {
    let assets = [];
    
    switch (currentCategory) {
        case 'avatars':
            assets = allAssets.avatars || [];
            break;
        case 'clothing':
            assets = allAssets.clothing || [];
            break;
        case 'worlds':
            assets = allAssets.worlds || [];
            break;
        case 'worldAssets':
            assets = allAssets.worldAssets || [];
            break;
        case 'textures':
            assets = allAssets.textures || [];
            break;
        case 'other':
            assets = allAssets.other || [];
            break;
        case 'favorites':
            const allAssetsList = getAllAssetsList();
            assets = allAssetsList.filter(a => favorites.has(a.id));
            break;
        case 'hidden':
            const allAssetsListHidden = getAllAssetsList();
            assets = allAssetsListHidden.filter(a => hidden.has(a.id));
            break;
        case 'recent':
            // Get recently viewed assets in reverse order (newest first)
            const allAssetsListRecent = getAllAssetsList();
            assets = recentlyViewed
                .map(id => allAssetsListRecent.find(a => a.id === id))
                .filter(a => a !== undefined)
                .reverse();
            break;
        default:
            assets = [
                ...(allAssets.avatars || []),
                ...(allAssets.clothing || []),
                ...(allAssets.worlds || []),
                ...(allAssets.worldAssets || []),
                ...(allAssets.textures || []),
                ...(allAssets.other || [])
            ];
    }
    
    // Filter out hidden items unless we're viewing the hidden category
    if (currentCategory !== 'hidden') {
        assets = assets.filter(a => !hidden.has(a.id));
    }
    
    return filterAndSortAssets(assets);
}

// Filter and sort assets
function filterAndSortAssets(assets) {
    let filtered = filterAssets(assets);
    
    // Apply shop filter
    if (shopFilter) {
        filtered = filtered.filter(asset => asset.shop === shopFilter);
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
        switch (sortBy) {
            case 'name-asc':
                return a.name.localeCompare(b.name);
            case 'name-desc':
                return b.name.localeCompare(a.name);
            case 'price-asc':
                const priceA = parseInt(a.price.replace(/[^\d]/g, '')) || 0;
                const priceB = parseInt(b.price.replace(/[^\d]/g, '')) || 0;
                return priceA - priceB;
            case 'price-desc':
                const priceA2 = parseInt(a.price.replace(/[^\d]/g, '')) || 0;
                const priceB2 = parseInt(b.price.replace(/[^\d]/g, '')) || 0;
                return priceB2 - priceA2;
            case 'shop-asc':
                return a.shop.localeCompare(b.shop);
            case 'date-desc':
                // Use ID as proxy for date (higher ID = newer)
                return b.id - a.id;
            default:
                return 0;
        }
    });
    
    return filtered;
}

// Filter assets
function filterAssets(assets) {
    let filtered = assets;

    // NSFW filter
    if (!showNSFW) {
        filtered = filtered.filter(asset => !asset.isNSFW);
    }

    // Search filter
    if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filtered = filtered.filter(asset => 
            asset.name.toLowerCase().includes(query) ||
            asset.description.toLowerCase().includes(query) ||
            asset.tags.some(tag => tag.toLowerCase().includes(query)) ||
            asset.shop.toLowerCase().includes(query)
        );
    }

    // Tag filter
    if (activeTags.size > 0) {
        filtered = filtered.filter(asset =>
            asset.tags.some(tag => activeTags.has(tag))
        );
    }

    return filtered;
}

// Render assets
function renderAssets() {
    const assets = getCurrentAssets(); // Already filtered and sorted

    // Update statistics visibility based on current category
    updateStatistics();
    
    assetGrid.innerHTML = '';

    if (assets.length === 0) {
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    assets.forEach(asset => {
        const card = createAssetCard(asset);
        assetGrid.appendChild(card);
    });
}

// Create asset card
function createAssetCard(asset) {
    const isNSFW = asset.isNSFW && !showNSFW;
    const isFavorite = favorites.has(asset.id);
    const isHidden = hidden.has(asset.id);
    const card = document.createElement('div');
    card.className = `asset-card ${isNSFW ? 'asset-card-nsfw' : ''}`;
    
    const thumbnailUrl = `/api/assets/${asset.id}/thumbnail?directoryPath=${encodeURIComponent(directoryPath)}`;
    
    card.innerHTML = `
        <div class="asset-thumbnail-wrapper">
            <img src="${thumbnailUrl}" alt="${asset.name}" class="asset-thumbnail ${isNSFW ? 'asset-thumbnail-nsfw' : ''}" loading="lazy" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'%3E%3Crect fill=\'%23334155\' width=\'200\' height=\'200\'/%3E%3Ctext fill=\'%2394a3b8\' font-family=\'sans-serif\' font-size=\'14\' x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\'%3ENo Image%3C/text%3E%3C/svg%3E'">
            <div class="asset-action-buttons">
                <button class="asset-favorite-btn ${isFavorite ? 'favorited' : ''}" 
                        data-asset-id="${asset.id}"
                        title="${isFavorite ? 'Remove from favorites' : 'Add to favorites'}">
                    ${isFavorite ? '⭐' : '☆'}
                </button>
                <button class="asset-hide-btn ${isHidden ? 'hidden' : ''}" 
                        data-asset-id="${asset.id}"
                        title="${isHidden ? 'Unhide' : 'Hide'}">
                    ${isHidden ? '👁️' : '🚫'}
                </button>
            </div>
        </div>
        <div class="asset-info">
            <div class="asset-name">${escapeHtml(asset.name)}</div>
            <div class="asset-meta">
                <span>${asset.category}</span>
                <span>${asset.price}</span>
            </div>
            ${isNSFW ? '<div class="nsfw-tag">NSFW</div>' : ''}
        </div>
    `;
    
    // Add event listeners for action buttons
    const favoriteBtn = card.querySelector('.asset-favorite-btn');
    if (favoriteBtn) {
        favoriteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFavorite(asset.id);
        });
    }
    
    const hideBtn = card.querySelector('.asset-hide-btn');
    if (hideBtn) {
        hideBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleHide(asset.id);
        });
    }
    
    card.addEventListener('click', (e) => {
        // Don't trigger if action buttons were clicked
        if (!e.target.closest('.asset-favorite-btn') && !e.target.closest('.asset-hide-btn')) {
            showAssetDetail(asset);
        }
    });

    return card;
}

// Toggle favorite
function toggleFavorite(assetId) {
    if (favorites.has(assetId)) {
        favorites.delete(assetId);
    } else {
        favorites.add(assetId);
    }
    
    // Save to localStorage
    localStorage.setItem('boothFavorites', JSON.stringify([...favorites]));
    
    // Update UI
    updateCounts();
    if (currentCategory === 'favorites') {
        renderAssets();
    } else {
        // Update favorite button in current view
        const allCards = document.querySelectorAll('.asset-card');
        allCards.forEach(card => {
            const btn = card.querySelector('.asset-favorite-btn');
            if (btn) {
                const cardAssetId = parseInt(btn.getAttribute('data-asset-id'));
                if (cardAssetId === assetId) {
                    const isFavorite = favorites.has(assetId);
                    btn.className = `asset-favorite-btn ${isFavorite ? 'favorited' : ''}`;
                    btn.textContent = isFavorite ? '⭐' : '☆';
                    btn.title = isFavorite ? 'Remove from favorites' : 'Add to favorites';
                }
            }
        });
        
        // Update favorite button in modal if open
        const modalBtn = document.querySelector('.asset-detail-favorite-btn');
        if (modalBtn) {
            const modalAssetId = parseInt(modalBtn.getAttribute('data-asset-id'));
            if (modalAssetId === assetId) {
                const isFavorite = favorites.has(assetId);
                modalBtn.className = `asset-detail-favorite-btn ${isFavorite ? 'favorited' : ''}`;
                modalBtn.textContent = isFavorite ? '⭐' : '☆';
                modalBtn.title = isFavorite ? 'Remove from favorites' : 'Add to favorites';
            }
        }
    }
}

// Toggle hide
function toggleHide(assetId) {
    if (hidden.has(assetId)) {
        hidden.delete(assetId);
    } else {
        hidden.add(assetId);
    }
    
    // Save to localStorage
    localStorage.setItem('boothHidden', JSON.stringify([...hidden]));
    
    // Update UI
    updateCounts();
    if (currentCategory === 'hidden') {
        renderAssets();
    } else {
        // Remove hidden items from view (unless in hidden category)
        renderAssets();
        
        // Update hide button in modal if open
        const modalBtn = document.querySelector('.asset-detail-hide-btn');
        if (modalBtn) {
            const modalAssetId = parseInt(modalBtn.getAttribute('data-asset-id'));
            if (modalAssetId === assetId) {
                const isHidden = hidden.has(assetId);
                modalBtn.className = `asset-detail-hide-btn ${isHidden ? 'hidden' : ''}`;
                modalBtn.textContent = isHidden ? '👁️' : '🚫';
                modalBtn.title = isHidden ? 'Unhide' : 'Hide';
            }
        }
    }
}

// Make toggleFavorite and toggleHide available globally
window.toggleFavorite = toggleFavorite;
window.toggleHide = toggleHide;

// URL Navigation
function updateURL() {
    const params = new URLSearchParams();
    if (currentCategory && currentCategory !== 'all') {
        params.set('category', currentCategory);
    }
    if (searchQuery) {
        params.set('search', searchQuery);
    }
    if (sortBy && sortBy !== 'name-asc') {
        params.set('sort', sortBy);
    }
    if (shopFilter) {
        params.set('shop', shopFilter);
    }
    if (showNSFW) {
        params.set('nsfw', '1');
    }
    if (currentAssetId) {
        params.set('asset', currentAssetId.toString());
    }
    
    const newURL = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.pushState({}, '', newURL);
}

function loadFromURL() {
    const params = new URLSearchParams(window.location.search);
    
    // Load category
    const category = params.get('category');
    if (category) {
        currentCategory = category;
        // Update active nav item
        navItems.forEach(nav => {
            nav.classList.remove('active');
            if (nav.dataset.category === category) {
                nav.classList.add('active');
            }
        });
    }
    
    // Load search
    const search = params.get('search');
    if (search) {
        searchQuery = search;
        searchInput.value = search;
    }
    
    // Load sort
    const sort = params.get('sort');
    if (sort) {
        sortBy = sort;
        sortSelect.value = sort;
    }
    
    // Load shop filter
    const shop = params.get('shop');
    if (shop) {
        shopFilter = shop;
        shopFilterSelect.value = shop;
    }
    
    // Load NSFW toggle
    const nsfw = params.get('nsfw');
    if (nsfw === '1') {
        showNSFW = true;
        document.getElementById('nsfwToggle').checked = true;
    }
    
    // Load asset ID and open modal if assets are loaded
    const assetId = params.get('asset');
    if (assetId) {
        const assetIdNum = parseInt(assetId, 10);
        if (!isNaN(assetIdNum)) {
            currentAssetId = assetIdNum;
            // Try to open the asset after a short delay to ensure assets are loaded
            setTimeout(() => {
                const allAssetsList = getAllAssetsList();
                if (allAssetsList.length > 0) {
                    const asset = allAssetsList.find(a => a.id === assetIdNum);
                    if (asset) {
                        showAssetDetail(asset);
                    } else {
                        // Asset not found, remove from URL
                        currentAssetId = null;
                        updateURL();
                    }
                }
            }, 100);
        }
    }
}

// Listen for browser back/forward
window.addEventListener('popstate', () => {
    loadFromURL();
    renderAssets();
});

// Load from URL on page load
loadFromURL();

// Load last used directory from localStorage
const lastDirectory = localStorage.getItem('boothLastDirectory');
if (lastDirectory && directoryInput) {
    directoryInput.value = lastDirectory;
    directoryPath = lastDirectory;
}

// Show asset detail modal
async function showAssetDetail(asset) {
    modalBody.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

    // Add to recently viewed
    addToRecentlyViewed(asset.id);

    // Find the asset in allAssets to get compatibility data
    let detailedAsset = null;
    const allAssetsList = getAllAssetsList();
    
    detailedAsset = allAssetsList.find(a => a.id === asset.id);
    
    // If not found in cache, fetch from API
    if (!detailedAsset) {
        try {
            const response = await fetch(`/api/assets/${asset.id}?directoryPath=${encodeURIComponent(directoryPath)}`);
            const result = await response.json();

            if (result.success) {
                detailedAsset = result.data;
            } else {
                modalBody.innerHTML = `<p>Error loading asset: ${result.error}</p>`;
                return;
            }
        } catch (error) {
            modalBody.innerHTML = `<p>Error: ${error.message}</p>`;
            return;
        }
    }

    renderAssetDetail(detailedAsset);
    assetModal.style.display = 'flex';
    
    // Update URL with asset ID
    currentAssetId = asset.id;
    updateURL();
}

// Add to recently viewed (max 10 items)
function addToRecentlyViewed(assetId) {
    // Remove if already exists
    recentlyViewed = recentlyViewed.filter(id => id !== assetId);
    // Add to front
    recentlyViewed.unshift(assetId);
    // Keep only last 10
    recentlyViewed = recentlyViewed.slice(0, 10);
    // Save to localStorage
    localStorage.setItem('boothRecentlyViewed', JSON.stringify(recentlyViewed));
}

// Helper function to render compatible items grid
function renderCompatibleItems(items, title) {
    if (!items || items.length === 0) return '';
    
    return `
        <div class="compatible-section">
            <h3>${title} (${items.length})</h3>
            <div class="compatible-grid">
                ${items.map(item => `
                    <div class="compatible-item" onclick="showAssetDetailById(${item.id})">
                        <img src="/api/assets/${item.id}/thumbnail?directoryPath=${encodeURIComponent(directoryPath)}" 
                             alt="${escapeHtml(item.name)}" 
                             class="compatible-item-thumbnail"
                             onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'150\' height=\'150\'%3E%3Crect fill=\'%23334155\' width=\'150\' height=\'150\'/%3E%3C/svg%3E'">
                        <div class="compatible-item-name">${escapeHtml(item.name)}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

// Show asset detail by ID (finds in allAssets cache)
function showAssetDetailById(assetId) {
    const allAssetsList = getAllAssetsList();
    
    const asset = allAssetsList.find(a => a.id === assetId);
    if (asset) {
        showAssetDetail(asset);
    } else {
        alert('Asset not found in cache');
    }
}

// Render asset detail
function renderAssetDetail(asset) {
    const images = asset.images && asset.images.length > 0 ? asset.images : [];
    const currentImageIndex = 0;
    
    let compatibleSections = [];
    
    // For avatars: show clothing, textures, and other compatible items
    if (asset.type === 'avatar') {
        if (asset.compatibleClothing && Array.isArray(asset.compatibleClothing) && asset.compatibleClothing.length > 0) {
            const compatibleClothing = (allAssets.clothing || []).filter(c => asset.compatibleClothing.includes(c.id));
            if (compatibleClothing.length > 0) {
                compatibleSections.push(renderCompatibleItems(compatibleClothing, 'Compatible Clothing'));
            }
        }
        if (asset.compatibleTextures && Array.isArray(asset.compatibleTextures) && asset.compatibleTextures.length > 0) {
            const compatibleTextures = (allAssets.textures || []).filter(t => asset.compatibleTextures.includes(t.id));
            if (compatibleTextures.length > 0) {
                compatibleSections.push(renderCompatibleItems(compatibleTextures, 'Compatible Textures & Materials'));
            }
        }
        if (asset.compatibleOther && Array.isArray(asset.compatibleOther) && asset.compatibleOther.length > 0) {
            const compatibleOther = (allAssets.other || []).filter(o => asset.compatibleOther.includes(o.id));
            if (compatibleOther.length > 0) {
                compatibleSections.push(renderCompatibleItems(compatibleOther, 'Other Compatible Items'));
            }
        }
    }
    // For clothing: show compatible avatars
    else if (asset.type === 'clothing') {
        if (asset.compatibleAvatars && Array.isArray(asset.compatibleAvatars) && asset.compatibleAvatars.length > 0) {
            const compatibleAvatars = (allAssets.avatars || []).filter(a => asset.compatibleAvatars.includes(a.id));
            if (compatibleAvatars.length > 0) {
                compatibleSections.push(renderCompatibleItems(compatibleAvatars, 'Compatible Avatars'));
            }
        }
    }
    // For other items (textures, etc.): show compatible avatars
    else if (asset.type === 'other') {
        if (asset.compatibleAvatars && Array.isArray(asset.compatibleAvatars) && asset.compatibleAvatars.length > 0) {
            const compatibleAvatars = (allAssets.avatars || []).filter(a => asset.compatibleAvatars.includes(a.id));
            if (compatibleAvatars.length > 0) {
                compatibleSections.push(renderCompatibleItems(compatibleAvatars, 'Compatible Avatars'));
            }
        }
    }
    
    const compatibleSection = compatibleSections.join('');

    // Build image gallery - use optimized image serving endpoint
    let imageGallery = '';
    if (images.length > 0) {
        // Use optimized endpoint for local images
        const firstImageUrl = `/api/assets/${asset.id}/images/0?directoryPath=${encodeURIComponent(directoryPath)}`;
        imageGallery = `
            <div class="image-gallery" data-asset-id="${asset.id}">
                <div class="gallery-main">
                    ${images.length > 1 ? `
                        <button class="gallery-nav gallery-prev" onclick="changeGalleryImage(${asset.id}, -1)" aria-label="Previous image">‹</button>
                        <button class="gallery-nav gallery-next" onclick="changeGalleryImage(${asset.id}, 1)" aria-label="Next image">›</button>
                    ` : ''}
                    <img src="${firstImageUrl}" alt="${escapeHtml(asset.name)}" class="asset-detail-image" id="gallery-image-${asset.id}"
                         loading="eager"
                         onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'300\' height=\'300\'%3E%3Crect fill=\'%23334155\' width=\'300\' height=\'300\'/%3E%3Ctext fill=\'%2394a3b8\' font-family=\'sans-serif\' font-size=\'16\' x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\'%3ENo Image%3C/text%3E%3C/svg%3E'">
                    ${images.length > 1 ? `
                        <div class="gallery-counter">1 / ${images.length}</div>
                    ` : ''}
                </div>
                ${images.length > 1 ? `
                    <div class="gallery-thumbnails">
                        ${images.map((img, idx) => {
                            const thumbUrl = `/api/assets/${asset.id}/images/${idx}?directoryPath=${encodeURIComponent(directoryPath)}`;
                            return `
                            <img src="${thumbUrl}" 
                                 alt="Thumbnail ${idx + 1}" 
                                 class="gallery-thumbnail ${idx === 0 ? 'active' : ''}"
                                 onclick="setGalleryImage(${asset.id}, ${idx})"
                                 loading="lazy"
                                 onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'60\' height=\'60\'%3E%3Crect fill=\'%23334155\' width=\'60\' height=\'60\'/%3E%3C/svg%3E'">
                        `;
                        }).join('')}
                    </div>
                ` : ''}
            </div>
        `;
    } else {
        // Fallback to thumbnail if no images
        const thumbnailUrl = `/api/assets/${asset.id}/thumbnail?directoryPath=${encodeURIComponent(directoryPath)}`;
        imageGallery = `
            <div class="image-gallery">
                <img src="${thumbnailUrl}" alt="${escapeHtml(asset.name)}" class="asset-detail-image"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'300\' height=\'300\'%3E%3Crect fill=\'%23334155\' width=\'300\' height=\'300\'/%3E%3Ctext fill=\'%2394a3b8\' font-family=\'sans-serif\' font-size=\'16\' x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' dy=\'.3em\'%3ENo Image%3C/text%3E%3C/svg%3E'">
            </div>
        `;
    }

    modalBody.innerHTML = `
        <div class="asset-detail">
            <div>
                ${imageGallery}
            </div>
            <div>
                <div class="asset-detail-header">
                    <h2>${escapeHtml(asset.name)}</h2>
                    <div class="asset-detail-actions-header">
                        <button class="asset-detail-favorite-btn ${favorites.has(asset.id) ? 'favorited' : ''}" 
                                data-asset-id="${asset.id}"
                                title="${favorites.has(asset.id) ? 'Remove from favorites' : 'Add to favorites'}">
                            ${favorites.has(asset.id) ? '⭐' : '☆'}
                        </button>
                        <button class="asset-detail-hide-btn ${hidden.has(asset.id) ? 'hidden' : ''}" 
                                data-asset-id="${asset.id}"
                                title="${hidden.has(asset.id) ? 'Unhide' : 'Hide'}">
                            ${hidden.has(asset.id) ? '👁️' : '🚫'}
                        </button>
                    </div>
                </div>
                <div class="asset-detail-meta">
                    <div class="asset-detail-meta-item">
                        <span class="asset-detail-meta-label">Category:</span>
                        <span class="asset-detail-meta-value">${escapeHtml(asset.category)}</span>
                    </div>
                    <div class="asset-detail-meta-item">
                        <span class="asset-detail-meta-label">Price:</span>
                        <span class="asset-detail-meta-value">${escapeHtml(asset.price)}${asset.isNSFW ? ' <span class="nsfw-tag">NSFW</span>' : ''}</span>
                    </div>
                    <div class="asset-detail-meta-item">
                        <span class="asset-detail-meta-label">Shop:</span>
                        <span class="asset-detail-meta-value">
                            <a href="${escapeHtml(asset.shopUrl)}" target="_blank" style="color: var(--primary-color);">${escapeHtml(asset.shop)}</a>
                        </span>
                    </div>
                    <div class="asset-detail-meta-item">
                        <span class="asset-detail-meta-label">Booth URL:</span>
                        <span class="asset-detail-meta-value">
                            <a href="${escapeHtml(asset.url)}" target="_blank" style="color: var(--primary-color);">View on Booth</a>
                        </span>
                    </div>
                </div>
                <div class="asset-detail-actions">
                    <button class="btn btn-secondary" onclick="openAssetFolder(${asset.id})">
                        <span style="margin-right: 0.5rem;">📁</span>
                        Open in Explorer
                    </button>
                </div>
                ${asset.description ? `
                    <div class="asset-detail-description-section">
                        <button class="description-toggle" onclick="toggleDescription()">
                            <span class="description-toggle-text">Show Description</span>
                            <span class="description-toggle-icon">▼</span>
                        </button>
                        <div class="asset-detail-description" style="display: none;">${escapeHtml(asset.description)}</div>
                    </div>
                ` : ''}
                ${asset.tags.length > 0 ? `
                    <div class="asset-detail-tags">
                        ${asset.tags.map(tag => `<span class="tag-chip" onclick="toggleTag('${escapeHtml(tag)}')">${escapeHtml(tag)}</span>`).join('')}
                    </div>
                ` : ''}
                ${compatibleSection}
            </div>
        </div>
    `;
    
    // Store images for this asset for gallery navigation
    if (images.length > 0) {
        window[`galleryImages_${asset.id}`] = images;
        window[`galleryIndex_${asset.id}`] = 0;
    }
    
    // Add event listeners for action buttons in modal
    setTimeout(() => {
        const modalFavoriteBtn = document.querySelector('.asset-detail-favorite-btn');
        if (modalFavoriteBtn) {
            // Remove any existing listeners by cloning
            const newBtn = modalFavoriteBtn.cloneNode(true);
            modalFavoriteBtn.parentNode.replaceChild(newBtn, modalFavoriteBtn);
            
            const assetId = parseInt(newBtn.getAttribute('data-asset-id'));
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFavorite(assetId);
            });
        }
        
        const modalHideBtn = document.querySelector('.asset-detail-hide-btn');
        if (modalHideBtn) {
            // Remove any existing listeners by cloning
            const newBtn = modalHideBtn.cloneNode(true);
            modalHideBtn.parentNode.replaceChild(newBtn, modalHideBtn);
            
            const assetId = parseInt(newBtn.getAttribute('data-asset-id'));
            newBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleHide(assetId);
            });
        }
    }, 0);
}

// Close modal
function closeModal() {
    assetModal.style.display = 'none';
    currentAssetId = null;
    updateURL(); // Remove asset ID from URL
}

// Search handler
function handleSearch(e) {
    searchQuery = e.target.value;
    updateURL();
    renderAssets();
}

// Build tag filters (removed from landing page - tags only shown in detail view)
function buildTagFilters() {
    // Tag filters removed from landing page to save space
    // Tags are still available in the asset detail modal
}

// Toggle tag filter
function toggleTag(tag) {
    if (activeTags.has(tag)) {
        activeTags.delete(tag);
    } else {
        activeTags.add(tag);
    }
    
    // Update UI
    document.querySelectorAll('.tag-chip').forEach(chip => {
        if (chip.textContent === tag) {
            chip.classList.toggle('active', activeTags.has(tag));
        }
    });
    
    renderAssets();
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Gallery navigation functions
function changeGalleryImage(assetId, direction) {
    const images = window[`galleryImages_${assetId}`];
    if (!images || images.length === 0) return;
    
    let currentIndex = window[`galleryIndex_${assetId}`] || 0;
    currentIndex += direction;
    
    if (currentIndex < 0) currentIndex = images.length - 1;
    if (currentIndex >= images.length) currentIndex = 0;
    
    setGalleryImage(assetId, currentIndex);
}

function setGalleryImage(assetId, index) {
    const images = window[`galleryImages_${assetId}`];
    if (!images || images.length === 0) return;
    
    if (index < 0 || index >= images.length) return;
    
    window[`galleryIndex_${assetId}`] = index;
    
    const mainImage = document.getElementById(`gallery-image-${assetId}`);
    const counter = mainImage?.parentElement?.querySelector('.gallery-counter');
    const thumbnails = document.querySelectorAll(`.gallery-thumbnail`);
    
    if (mainImage) {
        // Use optimized endpoint for local images
        const imageUrl = `/api/assets/${assetId}/images/${index}?directoryPath=${encodeURIComponent(directoryPath)}`;
        mainImage.src = imageUrl;
    }
    
    if (counter) {
        counter.textContent = `${index + 1} / ${images.length}`;
    }
    
    thumbnails.forEach((thumb, idx) => {
        thumb.classList.toggle('active', idx === index);
    });
}

// Open asset folder in file explorer
async function openAssetFolder(assetId) {
    try {
        const response = await fetch(
            `/api/assets/${assetId}/open-folder?directoryPath=${encodeURIComponent(directoryPath)}`,
            { method: 'POST' }
        );
        const result = await response.json();
        
        if (!result.success) {
            alert(`Error: ${result.error || 'Failed to open folder'}`);
        }
    } catch (error) {
        alert(`Error opening folder: ${error.message}`);
    }
}

// Toggle description visibility
function toggleDescription() {
    const description = document.querySelector('.asset-detail-description');
    const toggleText = document.querySelector('.description-toggle-text');
    const toggleIcon = document.querySelector('.description-toggle-icon');
    
    if (description && toggleText && toggleIcon) {
        if (description.style.display === 'none') {
            description.style.display = 'block';
            toggleText.textContent = 'Hide Description';
            toggleIcon.textContent = '▲';
        } else {
            description.style.display = 'none';
            toggleText.textContent = 'Show Description';
            toggleIcon.textContent = '▼';
        }
    }
}

// NSFW toggle handler
const nsfwToggle = document.getElementById('nsfwToggle');
if (nsfwToggle) {
    nsfwToggle.addEventListener('change', (e) => {
        showNSFW = e.target.checked;
        updateURL();
        renderAssets();
    });
}

// Make functions available globally for onclick handlers
window.showAssetDetail = showAssetDetail;
window.showAssetDetailById = showAssetDetailById;
window.toggleTag = toggleTag;
window.toggleDescription = toggleDescription;
window.changeGalleryImage = changeGalleryImage;
window.setGalleryImage = setGalleryImage;
window.openAssetFolder = openAssetFolder;

