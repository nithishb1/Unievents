// ============================================
// UniEvent Location Utility Module
// Handles browser geolocation, IP fallback, Nominatim search,
// reverse geocoding, location state, and location selection.
// ============================================

const _API_BASE = 'http://localhost:5000/api';
const _IPAPI_URL = 'https://ipapi.co/json/';
const _NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

const LocationService = {
    STORAGE_KEY: 'unievent_location_cache',
    searchTimer: null,
    currentSearchResults: [],

    // ─── High-Accuracy GPS via Browser Geolocation API ───────────────────────
    getUserLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation is not supported by your browser'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                        accuracy: position.coords.accuracy
                    });
                },
                (error) => {
                    reject(error);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0
                }
            );
        });
    },

    // ─── Server-Proxy: Combined location details (Roads + Places + Geocoding) ─
    async fetchLocationDetails(lat, lng) {
        try {
            const response = await fetch(`${_API_BASE}/location/details?lat=${lat}&lng=${lng}`);
            if (!response.ok) throw new Error('Location details API failed');
            return await response.json();
        } catch (err) {
            console.warn('fetchLocationDetails failed:', err.message);
            return null;
        }
    },

    // ─── IP-Based Location Fallback ─────────────────────────────────────────
    async getIpLocation() {
        try {
            const response = await fetch(_IPAPI_URL, {
                headers: { 'Accept': 'application/json' }
            });
            if (!response.ok) throw new Error('IP lookup failed');
            const data = await response.json();
            const lat = parseFloat(data.latitude || data.lat);
            const lng = parseFloat(data.longitude || data.lon);
            if (!lat || !lng) throw new Error('IP location missing coordinates');

            const city = this._formatIpLocation(data);
            const location = { lat, lng, city, source: 'ip' };
            this.setStoredLocation(lat, lng, city, data);
            return location;
        } catch (err) {
            console.warn('getIpLocation failed:', err.message);
            return null;
        }
    },

    _formatIpLocation(data) {
        const parts = [];
        if (data.city) parts.push(data.city);
        if (data.region) parts.push(data.region);
        if (data.country_name) parts.push(data.country_name);
        return parts.filter(Boolean).join(', ') || 'Unknown Location';
    },

    // ─── OpenStreetMap Nominatim Reverse Geocoding ──────────────────────────
    async reverseGeocodeNominatim(lat, lng) {
        try {
            const response = await fetch(`${_NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=14`, {
                headers: { 'Accept': 'application/json' }
            });
            if (!response.ok) throw new Error('Reverse geocode lookup failed');
            const data = await response.json();
            if (!data || !data.address) return 'Unknown Location';
            return this._extractDisplayName(data);
        } catch (err) {
            console.warn('reverseGeocodeNominatim failed:', err.message);
            return 'Unknown Location';
        }
    },

    async reverseGeocodeGoogle(lat, lng) {
        try {
            const response = await fetch(`${_API_BASE}/geocode/reverse?lat=${lat}&lng=${lng}`);
            if (!response.ok) throw new Error('Google reverse geocode failed');
            const data = await response.json();
            if (!data || !data.city || data.city === 'Unknown Location') return null;
            return data.city;
        } catch (err) {
            console.warn('reverseGeocodeGoogle failed:', err.message);
            return null;
        }
    },

    _extractDisplayName(result) {
        if (!result) return 'Unknown Location';
        if (result.display_name) return result.display_name;

        const address = result.address || {};
        const parts = [
            address.road,
            address.neighbourhood,
            address.suburb,
            address.village,
            address.town,
            address.city,
            address.county,
            address.state,
            address.country
        ];
        return parts.filter(Boolean).slice(0, 4).join(', ') || 'Unknown Location';
    },

    _formatSearchMeta(result) {
        const address = result.address || {};
        const place = address.city || address.town || address.village || address.hamlet || address.municipality || address.county || '';
        const region = address.state || '';
        return [place, region].filter(Boolean).join(', ') || result.type || 'Place';
    },

    _formatSearchTitle(result) {
        if (result.name) return result.name;
        if (result.display_name) return result.display_name.split(',')[0];
        return this._extractDisplayName(result);
    },

    // ─── Search Normalization & Typo Tolerance ──────────────────────────────
    _normalizeQuery(query) {
        let q = query.toLowerCase().trim();
        // Replace common patterns
        q = q.replace(/tankbund/g, 'tank bund');
        q = q.replace(/miyapr/g, 'miyapur');
        return q;
    },

    _levenshteinDistance(a, b) {
        if (!a || !b) return (a || b || '').length;
        const matrix = [];
        for (let i = 0; i <= b.length; i++) { matrix[i] = [i]; }
        for (let j = 0; j <= a.length; j++) { matrix[0][j] = j; }
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
                    );
                }
            }
        }
        return matrix[b.length][a.length];
    },

    // ─── OpenStreetMap Nominatim Search Suggestions ─────────────────────────
    async _fetchNominatim(url) {
        console.log('Nominatim Final Query:', url);
        try {
            const response = await fetch(url, {
                headers: {
                    'Accept': 'application/json'
                }
            });
            if (!response.ok) throw new Error('Nominatim request failed');
            const results = await response.json();
            console.log('Nominatim API Response:', results);
            return Array.isArray(results) ? results : [];
        } catch (err) {
            console.warn('_fetchNominatim failed:', err.message);
            return [];
        }
    },

    async searchLocationSuggestions(rawQuery) {
        try {
            const cleanQuery = this._normalizeQuery(String(rawQuery || ''));
            if (cleanQuery.length < 2) return [];

            const params = [
                'format=json',
                'addressdetails=1',
                'limit=8',
                'countrycodes=in'
            ].join('&');

            // 1. Try original query
            let url = `${_NOMINATIM_BASE}/search?${params}&q=${encodeURIComponent(cleanQuery)}`;
            let results = await this._fetchNominatim(url);

            // 2. Retry with split words (e.g. if User typed "tankbund" without normalization)
            // (Normalization already handles known ones, but let's do a generic split fallback if no results)
            if (!results.length) {
                const splitQuery = cleanQuery.replace(/([a-z])([A-Z])/g, '$1 $2');
                if (splitQuery !== cleanQuery) {
                     url = `${_NOMINATIM_BASE}/search?${params}&q=${encodeURIComponent(splitQuery)}`;
                     results = await this._fetchNominatim(url);
                }
            }

            // 3. Retry by appending city
            if (!results.length) {
                const withCityQuery = cleanQuery + ' hyderabad';
                url = `${_NOMINATIM_BASE}/search?${params}&q=${encodeURIComponent(withCityQuery)}`;
                results = await this._fetchNominatim(url);
            }
            
            // 4. Fallback to just city
            if (!results.length) {
                url = `${_NOMINATIM_BASE}/search?${params}&q=hyderabad`;
                results = await this._fetchNominatim(url);
            }

            // Typo Tolerance: Sort results by similarity (Levenshtein distance)
            if (results.length > 0) {
                results.forEach(res => {
                    const name = res.name ? res.name.toLowerCase() : (res.display_name ? res.display_name.split(',')[0].toLowerCase() : '');
                    res._score = this._levenshteinDistance(cleanQuery, name);
                });
                results.sort((a, b) => a._score - b._score);
            }

            return results;
        } catch (err) {
            console.warn('searchLocationSuggestions failed:', err.message || err);
            return [];
        }
    },

    // ─── localStorage persistence ─────────────────────────────────────────────
    setStoredLocation(lat, lng, city, details = null) {
        const data = { lat, lng, city, details, timestamp: Date.now() };
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    },

    getStoredLocation() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (!raw) return null;
            return JSON.parse(raw);
        } catch {
            return null;
        }
    },

    clearStoredLocation() {
        localStorage.removeItem(this.STORAGE_KEY);
    },

    // ─── Haversine Distance (client-side) ────────────────────────────────────
    calculateDistance(lat1, lng1, lat2, lng2) {
        const R = 6371000;
        const toRad = (d) => d * Math.PI / 180;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    },

    formatDistance(meters) {
        if (meters === undefined || meters === null) return '';
        if (meters < 1000) return `${Math.round(meters)} m away`;
        return `${(meters / 1000).toFixed(1)} km away`;
    },

    // ─── Main Init Flow ───────────────────────────────────────────────────────
    async init() {
        const stored = this.getStoredLocation();
        if (stored) return stored;

        // Do not force geolocation prompt automatically on load.
        // Return null so the app prompts the user gracefully via UI.
        return null;
    },

    async _resolveLocation(coords) {
        const { lat, lng } = coords;
        const details = await this.fetchLocationDetails(lat, lng);

        let city = null;
        if (details && details.city && details.city !== 'Unknown Location') {
            city = details.city;
        } else {
            city = await this.reverseGeocodeGoogle(lat, lng) || await this.reverseGeocodeNominatim(lat, lng);
        }

        const location = {
            lat,
            lng,
            city,
            geocode: details ? details.geocode : null,
            nearbyPlaces: details ? details.nearbyPlaces : [],
            colleges: details ? details.colleges : [],
            landmarks: details ? details.landmarks : [],
            nearbyRoadNames: details ? details.nearbyRoadNames : [],
            snappedRoads: details ? details.snappedRoads : []
        };

        this.setStoredLocation(lat, lng, city, details);
        return location;
    },

    // ─── Location Banner Renderer ─────────────────────────────────────────────
    renderLocationBanner(container, location) {
        if (!container) return;

        if (location && location.loading) {
            container.innerHTML = `
                <div class="flex items-center justify-between bg-slate-50 dark:bg-slate-900 rounded-xl px-4 py-3 border border-slate-200 dark:border-slate-700 shadow-sm mb-6 animate-fadeIn">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 animate-pulse-soft">
                            <span class="material-icons text-primary text-xl">my_location</span>
                        </div>
                        <div class="min-w-0 pr-4">
                            <p class="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Detecting location</p>
                            <p class="text-sm font-bold text-slate-900 dark:text-white truncate">Looking up your current area…</p>
                        </div>
                    </div>
                    <button onclick="LocationService.openManualLocationModal()" 
                        class="flex-shrink-0 flex items-center gap-1 text-xs font-medium text-primary bg-primary/5 hover:bg-primary/15 transition-colors px-3 py-1.5 rounded-lg border border-primary/10">
                        <span class="material-icons text-sm">location_searching</span> Search
                    </button>
                </div>
            `;
            return;
        }

        if (location && location.city && location.city !== 'Unknown Location') {
            container.innerHTML = `
                <div class="flex items-center justify-between bg-white dark:bg-slate-800 rounded-xl px-4 py-3 border border-slate-200 dark:border-slate-700 shadow-sm mb-6 animate-fadeIn">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                            <span class="material-icons text-green-600 text-xl">my_location</span>
                        </div>
                        <div class="min-w-0 pr-4">
                            <p class="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Your Location</p>
                            <p class="text-sm font-bold text-slate-900 dark:text-white truncate">${location.city}</p>
                        </div>
                    </div>
                    <button onclick="LocationService.openManualLocationModal()" 
                        class="flex-shrink-0 flex items-center gap-1 text-xs font-medium text-primary bg-primary/5 hover:bg-primary/15 transition-colors px-3 py-1.5 rounded-lg border border-primary/10">
                        <span class="material-icons text-sm">edit_location</span> Change
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="flex items-center justify-between bg-amber-50 dark:bg-amber-900/10 rounded-xl px-4 py-3 border border-amber-200 dark:border-amber-800 mb-6 animate-fadeIn">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 bg-amber-100 dark:bg-amber-900/20 rounded-full flex items-center justify-center flex-shrink-0">
                        <span class="material-icons text-amber-600 text-xl">location_off</span>
                    </div>
                    <div class="min-w-0 pr-4">
                        <p class="text-sm font-medium text-amber-800 dark:text-amber-200">Location required</p>
                        <p class="text-xs text-amber-600 dark:text-amber-400 truncate">Enable location or search manually to discover nearby events.</p>
                    </div>
                </div>
                <button onclick="LocationService.openManualLocationModal()" 
                    class="flex-shrink-0 flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors shadow-sm">
                    <span class="material-icons text-sm">search</span> Set Location
                </button>
            </div>
        `;
    },

    async detectLocation() {
        try {
            const coords = await this.getUserLocation();
            const location = await this._resolveLocation(coords);
            this.setStoredLocation(location.lat, location.lng, location.city, location.geocode || null);
            window.dispatchEvent(new CustomEvent('locationChanged', { detail: location }));
            return location;
        } catch (error) {
            console.warn('detectLocation failed:', error.message || error);
            const fallback = await this.getIpLocation();
            if (fallback) {
                window.dispatchEvent(new CustomEvent('locationChanged', { detail: fallback }));
                return fallback;
            }
            return null;
        }
    },

    async detectMyLocation() {
        const statusEl = document.getElementById('location-search-status');
        if (statusEl) statusEl.textContent = 'Detecting your current location...';

        const location = await this.detectLocation();
        if (location) {
            this.closeLocationModal();
            const banner = document.getElementById('location-banner');
            if (banner) this.renderLocationBanner(banner, location);
            if (typeof showToast === 'function') showToast(`Location detected: ${location.city}`, 'success');
            return location;
        }

        if (statusEl) statusEl.textContent = 'Unable to detect your location. Please search manually.';
        if (typeof showToast === 'function') showToast('Unable to detect location. Please search manually.', 'error', 5000);
        return null;
    },

    async handleLocationSelection(place) {
        try {
            const lat = parseFloat(place.lat);
            const lng = parseFloat(place.lon);
            const city = this._extractDisplayName(place);

            const details = await this.fetchLocationDetails(lat, lng);
            // Prioritize the user-selected name from Nominatim (city) over Google's generalized reverse geocode
            const finalCity = (city && city !== 'Unknown Location') ? city : 
                              (details && details.city && details.city !== 'Unknown Location' ? details.city : 'Unknown Location');

            const location = {
                lat,
                lng,
                city: finalCity,
                geocode: details ? details.geocode : null,
                nearbyPlaces: details ? details.nearbyPlaces : [],
                colleges: details ? details.colleges : [],
                landmarks: details ? details.landmarks : [],
                nearbyRoadNames: details ? details.nearbyRoadNames : [],
                snappedRoads: details ? details.snappedRoads : []
            };

            this.setStoredLocation(lat, lng, finalCity, details);
            this.closeLocationModal();

            const banner = document.getElementById('location-banner');
            if (banner) this.renderLocationBanner(banner, location);
            window.dispatchEvent(new CustomEvent('locationChanged', { detail: location }));

            if (typeof showToast === 'function') {
                showToast(`Location updated to ${finalCity}`, 'success');
            }
        } catch (err) {
            console.error('Error in handleLocationSelection:', err);
            const statusElement = document.getElementById('location-search-status');
            if (statusElement) statusElement.textContent = 'Error updating location. Please try again.';
            if (typeof showToast === 'function') showToast('Failed to update location.', 'error');
        }
    },

    closeLocationModal() {
        const modal = document.getElementById('location-manual-modal');
        if (modal) {
            modal.classList.add('opacity-0');
            modal.classList.remove('animate-fadeIn');
            modal.style.transition = 'opacity 0.2s ease-out';
            setTimeout(() => {
                modal.remove();
            }, 200);
        }
        const style = document.getElementById('location-manual-modal-styles');
        if (style) style.remove();
    },

    async openManualLocationModal() {
        this.closeLocationModal();

        const modalHTML = `
            <div id="location-manual-modal" class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fadeIn">
                <div class="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl p-6 relative">
                    <button id="location-manual-modal-close" class="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors dark:hover:bg-slate-800">
                        <span class="material-icons">close</span>
                    </button>
                    <div class="mb-6">
                        <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-1">Set Your Location</h3>
                        <p class="text-sm text-slate-500 dark:text-slate-400">Search for roads, landmarks, universities, colleges, or neighborhoods.</p>
                    </div>
                    <div class="grid gap-4 mb-4">
                        <div class="relative">
                            <span class="material-icons absolute left-4 top-3.5 text-primary text-xl">search</span>
                            <input type="text" id="manual-location-input"
                                class="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-primary focus:border-primary text-slate-900 dark:text-white text-base shadow-sm transition-all placeholder:text-slate-400"
                                placeholder="Start typing a road, university, landmark or area..." autocomplete="off">
                        </div>
                        <div class="flex flex-col sm:flex-row gap-3">
                            <button id="detect-my-location-btn" type="button" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-indigo-700 transition-colors">
                                <span class="material-icons">my_location</span>
                                Detect My Location
                            </button>
                            <button id="clear-location-search-btn" type="button" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                <span class="material-icons">clear</span>
                                Clear Search
                            </button>
                        </div>
                        <p id="location-search-status" class="text-xs text-slate-500 dark:text-slate-400">Type to search for roads, colleges, landmarks, or nearby areas.</p>
                    </div>
                    <div id="location-search-results" class="max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/90 shadow-sm relative z-10 pointer-events-auto"></div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const inputElement = document.getElementById('manual-location-input');
        const resultsContainer = document.getElementById('location-search-results');
        const statusElement = document.getElementById('location-search-status');

        const style = document.createElement('style');
        style.id = 'location-manual-modal-styles';
        style.innerHTML = `
            #location-manual-modal .location-suggestion { display: block; width: 100%; text-align: left; padding: 14px 18px; border-bottom: 1px solid rgba(148, 163, 184, 0.15); background: transparent; color: #0f172a; }
            #location-manual-modal .location-suggestion:last-child { border-bottom: none; }
            #location-manual-modal .location-suggestion:hover, #location-manual-modal .location-suggestion.selected { background: rgba(59, 130, 246, 0.08); }
            #location-manual-modal .location-suggestion-title { font-weight: 600; color: #0f172a; }
            #location-manual-modal .location-suggestion-meta { display: block; margin-top: 4px; font-size: 0.9rem; color: #475569; }
            .dark #location-manual-modal .location-suggestion-title { color: #f8fafc; }
            .dark #location-manual-modal .location-suggestion-meta { color: #cbd5e1; }
        `;
        document.head.appendChild(style);

        inputElement.focus();

        const clearResults = () => {
            if (!resultsContainer) return;
            resultsContainer.innerHTML = '<div class="px-5 py-4 text-sm text-slate-500 dark:text-slate-400">Type at least 2 characters to search.</div>';
        };

        const renderResults = (results) => {
            if (!resultsContainer) return;
            if (!results.length) {
                resultsContainer.innerHTML = '<div class="px-5 py-4 text-sm text-slate-500 dark:text-slate-400">No matching places found. Try a broader search.</div>';
                return;
            }
            resultsContainer.innerHTML = results.map((place, index) => `
                <button type="button" class="location-suggestion w-full text-left p-3 border-b border-slate-100 hover:bg-slate-50 transition-colors" data-place-id="${place.place_id}">
                    <span class="location-suggestion-title block font-semibold text-slate-800">${this._formatSearchTitle(place)}</span>
                    <span class="location-suggestion-meta block text-xs text-slate-500">${this._formatSearchMeta(place)}</span>
                </button>
            `).join('');

            resultsContainer.querySelectorAll('.location-suggestion').forEach((button, index) => {
                button.addEventListener('click', async () => {
                    const result = results[index];
                    if (result) {
                        button.classList.add('opacity-50', 'pointer-events-none');
                        button.innerHTML = '<span class="location-suggestion-title block font-semibold text-primary">Setting location...</span>';
                        if (statusElement) statusElement.textContent = 'Updating location...';
                        await this.handleLocationSelection(result);
                    }
                });
            });
        };

        const searchLocations = async (query) => {
            if (!query || query.length < 2) {
                clearResults();
                if (statusElement) statusElement.textContent = 'Type at least 2 characters to search.';
                return;
            }

            if (statusElement) statusElement.textContent = 'Searching...';
            if (resultsContainer) {
                resultsContainer.innerHTML = '<div class="px-5 py-4 text-sm text-slate-500 dark:text-slate-400">Searching...</div>';
            }

            this.currentSearchResults = await this.searchLocationSuggestions(query);
            renderResults(this.currentSearchResults);

            if (statusElement) {
                statusElement.textContent = this.currentSearchResults.length
                    ? 'Tap a result to set your location.'
                    : 'No places found. Try another name.';
            }
        };

        inputElement.addEventListener('input', (event) => {
            const query = event.target.value.trim();
            if (query.length >= 2) {
                if (statusElement) statusElement.textContent = 'Typing...';
            } else {
                if (statusElement) statusElement.textContent = 'Type to search for roads, colleges, landmarks, or nearby areas.';
            }
            clearTimeout(this.searchTimer);
            this.searchTimer = setTimeout(() => searchLocations(query), 350);
        });

        inputElement.addEventListener('keydown', (event) => {
            const items = Array.from(resultsContainer.querySelectorAll('.location-suggestion'));
            if (!items.length) return;

            const activeIndex = items.findIndex(item => item.classList.contains('selected'));
            let nextIndex = activeIndex;
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                nextIndex = activeIndex < items.length - 1 ? activeIndex + 1 : 0;
            }
            if (event.key === 'ArrowUp') {
                event.preventDefault();
                nextIndex = activeIndex > 0 ? activeIndex - 1 : items.length - 1;
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                const target = items[activeIndex] || items[0];
                target?.click();
                return;
            }

            items.forEach((item, index) => {
                item.classList.toggle('selected', index === nextIndex);
            });
            items[nextIndex]?.scrollIntoView({ block: 'nearest' });
        });

        document.getElementById('detect-my-location-btn').addEventListener('click', async () => {
            if (statusElement) statusElement.textContent = 'Detecting your current location...';
            await this.detectMyLocation();
        });

        document.getElementById('clear-location-search-btn').addEventListener('click', () => {
            inputElement.value = '';
            clearResults();
            if (statusElement) statusElement.textContent = 'Type to search for roads, colleges, landmarks, or nearby areas.';
            inputElement.focus();
        });

        document.getElementById('location-manual-modal-close').addEventListener('click', () => {
            this.closeLocationModal();
        });
    }
};
