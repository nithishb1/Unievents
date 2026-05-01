const https = require('https');

// ============================================
// Helper: Promise-based HTTPS GET returning parsed JSON
// ============================================
function httpsGetJSON(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    resolve(null);
                }
            });
        }).on('error', () => resolve(null));
    });
}

/**
 * Geocode a text address into {lat, lng} using Google Geocoding API.
 * Falls back gracefully if API key is not set.
 */
async function geocodeAddress(address) {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        return null; // Skip if API key not configured
    }

    const encoded = encodeURIComponent(address);
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encoded}&key=${apiKey}`;

    const json = await httpsGetJSON(url);
    if (json && json.status === 'OK' && json.results.length > 0) {
        const { lat, lng } = json.results[0].geometry.location;
        return { lat, lng };
    }
    return null;
}

/**
 * Enhanced reverse geocode — returns detailed location info:
 * { street, sublocality, locality, area, city, state, formatted, route }
 * Falls back gracefully if API key is not set.
 */
async function reverseGeocode(lat, lng) {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        return null;
    }

    // Use result_type filters to get street-level + area-level results
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;

    const json = await httpsGetJSON(url);
    if (!json || json.status !== 'OK' || !json.results || json.results.length === 0) {
        return null;
    }

    // Parse ALL results for maximum detail
    let street = '';
    let route = '';
    let sublocality = '';
    let sublocalityL1 = '';
    let sublocalityL2 = '';
    let neighborhood = '';
    let locality = '';
    let city = '';
    let state = '';
    let formattedAddress = json.results[0].formatted_address || '';

    // Iterate through ALL results (not just the first) for richer data
    for (const result of json.results) {
        for (const component of result.address_components) {
            const types = component.types;
            if (types.includes('street_number') && !street) {
                street = component.long_name;
            }
            if (types.includes('route') && !route) {
                route = component.long_name;
            }
            if (types.includes('sublocality_level_2') && !sublocalityL2) {
                sublocalityL2 = component.long_name;
            }
            if (types.includes('sublocality_level_1') && !sublocalityL1) {
                sublocalityL1 = component.long_name;
            }
            if ((types.includes('sublocality') || types.includes('sublocality_level_1')) && !sublocality) {
                sublocality = component.long_name;
            }
            if (types.includes('neighborhood') && !neighborhood) {
                neighborhood = component.long_name;
            }
            if (types.includes('locality') && !locality) {
                locality = component.long_name;
            }
            if (types.includes('administrative_area_level_2') && !city) {
                city = component.long_name;
            }
            if (types.includes('administrative_area_level_1') && !state) {
                state = component.long_name;
            }
        }
    }

    // Build the best area name
    const area = neighborhood || sublocalityL2 || sublocalityL1 || sublocality || '';
    const displayCity = locality || city || '';

    // Build a rich display name: "Area, Sublocality, City" or fallback
    let displayName = '';
    const parts = [];
    if (route) parts.push(route);
    if (area && area !== route) parts.push(area);
    if (sublocality && sublocality !== area) parts.push(sublocality);
    if (displayCity && displayCity !== sublocality && displayCity !== area) parts.push(displayCity);

    if (parts.length > 0) {
        displayName = parts.join(', ');
    } else {
        displayName = formattedAddress;
    }

    return displayName;
}

/**
 * Detailed reverse geocode — returns structured data object
 * Used by the /api/location/details endpoint
 */
async function reverseGeocodeDetailed(lat, lng) {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        return null;
    }

    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
    const json = await httpsGetJSON(url);

    if (!json || json.status !== 'OK' || !json.results || json.results.length === 0) {
        return null;
    }

    let street = '';
    let route = '';
    let sublocality = '';
    let sublocalityL1 = '';
    let sublocalityL2 = '';
    let neighborhood = '';
    let locality = '';
    let city = '';
    let state = '';
    let postalCode = '';
    let formattedAddress = json.results[0].formatted_address || '';

    for (const result of json.results) {
        for (const component of result.address_components) {
            const types = component.types;
            if (types.includes('street_number') && !street) street = component.long_name;
            if (types.includes('route') && !route) route = component.long_name;
            if (types.includes('sublocality_level_2') && !sublocalityL2) sublocalityL2 = component.long_name;
            if (types.includes('sublocality_level_1') && !sublocalityL1) sublocalityL1 = component.long_name;
            if ((types.includes('sublocality') || types.includes('sublocality_level_1')) && !sublocality) sublocality = component.long_name;
            if (types.includes('neighborhood') && !neighborhood) neighborhood = component.long_name;
            if (types.includes('locality') && !locality) locality = component.long_name;
            if (types.includes('administrative_area_level_2') && !city) city = component.long_name;
            if (types.includes('administrative_area_level_1') && !state) state = component.long_name;
            if (types.includes('postal_code') && !postalCode) postalCode = component.long_name;
        }
    }

    const area = neighborhood || sublocalityL2 || sublocalityL1 || sublocality || '';
    const displayCity = locality || city || '';

    // Build rich display name
    const parts = [];
    if (route) parts.push(route);
    if (area && area !== route) parts.push(area);
    if (sublocality && sublocality !== area) parts.push(sublocality);
    if (displayCity && displayCity !== sublocality && displayCity !== area) parts.push(displayCity);

    return {
        street: street ? `${street} ${route}` : route,
        route,
        neighborhood,
        sublocality,
        sublocalityL1,
        sublocalityL2,
        locality,
        city: displayCity,
        state,
        postalCode,
        area,
        formattedAddress,
        displayName: parts.length > 0 ? parts.join(', ') : formattedAddress
    };
}

/**
 * Snap coordinates to nearest road using Google Roads API
 * Returns snapped lat/lng and placeId for each point
 */
async function snapToRoads(lat, lng) {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        return null;
    }

    const url = `https://roads.googleapis.com/v1/nearestRoads?points=${lat},${lng}&key=${apiKey}`;
    const json = await httpsGetJSON(url);

    if (!json || !json.snappedPoints || json.snappedPoints.length === 0) {
        return null;
    }

    return json.snappedPoints.map(p => ({
        lat: p.location.latitude,
        lng: p.location.longitude,
        placeId: p.placeId,
        originalIndex: p.originalIndex
    }));
}

/**
 * Fetch nearby places using Google Places API (Nearby Search)
 * Returns detailed places: colleges, roads, landmarks, establishments
 */
async function nearbyPlaces(lat, lng, radius = 3000, type = null) {
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        return [];
    }

    // Define the types to search for rich, detailed results
    const searchTypes = type 
        ? [type] 
        : ['university', 'school', 'point_of_interest', 'establishment'];

    let allPlaces = [];
    const seenPlaceIds = new Set();

    for (const searchType of searchTypes) {
        const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radius}&type=${searchType}&key=${apiKey}`;
        const json = await httpsGetJSON(url);

        if (json && json.status === 'OK' && json.results) {
            for (const place of json.results) {
                if (!seenPlaceIds.has(place.place_id)) {
                    seenPlaceIds.add(place.place_id);
                    allPlaces.push({
                        placeId: place.place_id,
                        name: place.name,
                        vicinity: place.vicinity,
                        types: place.types,
                        lat: place.geometry.location.lat,
                        lng: place.geometry.location.lng,
                        rating: place.rating || null,
                        userRatingsTotal: place.user_ratings_total || 0,
                        icon: place.icon,
                        openNow: place.opening_hours ? place.opening_hours.open_now : null,
                        category: categorizePlace(place.types)
                    });
                }
            }
        }
    }

    // Sort by relevance (rating * total ratings) to surface best results
    allPlaces.sort((a, b) => {
        const scoreA = (a.rating || 0) * Math.log(1 + (a.userRatingsTotal || 0));
        const scoreB = (b.rating || 0) * Math.log(1 + (b.userRatingsTotal || 0));
        return scoreB - scoreA;
    });

    return allPlaces;
}

/**
 * Categorize a place by its Google types array into a human-friendly category
 */
function categorizePlace(types) {
    if (!types || types.length === 0) return 'Other';
    if (types.includes('university') || types.includes('school')) return 'Education';
    if (types.includes('hospital') || types.includes('doctor') || types.includes('pharmacy')) return 'Healthcare';
    if (types.includes('restaurant') || types.includes('cafe') || types.includes('food')) return 'Food & Dining';
    if (types.includes('shopping_mall') || types.includes('store')) return 'Shopping';
    if (types.includes('park') || types.includes('tourist_attraction')) return 'Landmark';
    if (types.includes('transit_station') || types.includes('bus_station') || types.includes('train_station')) return 'Transit';
    if (types.includes('place_of_worship')) return 'Religious';
    if (types.includes('museum') || types.includes('library')) return 'Culture';
    if (types.includes('gym') || types.includes('stadium')) return 'Sports';
    return 'Establishment';
}

/**
 * Combined location details: reverse geocode + snap to roads + nearby places
 * This is the main function used by the enhanced /api/location/details endpoint
 */
async function getLocationDetails(lat, lng) {
    // Run all three API calls in parallel for speed
    const [geocodeResult, roadsResult, placesResult] = await Promise.all([
        reverseGeocodeDetailed(lat, lng),
        snapToRoads(lat, lng),
        nearbyPlaces(lat, lng, 3000)
    ]);

    // Extract road names from snapped points via reverse geocoding
    let nearbyRoads = [];
    if (roadsResult && roadsResult.length > 0) {
        // Get road names by reverse geocoding snapped points
        const roadNames = new Set();
        for (const snapped of roadsResult.slice(0, 3)) {
            const roadGeo = await reverseGeocodeDetailed(snapped.lat, snapped.lng);
            if (roadGeo && roadGeo.route) {
                roadNames.add(roadGeo.route);
            }
        }
        nearbyRoads = Array.from(roadNames);
    }

    // Build enriched city name
    let enrichedCity = 'Unknown Location';
    if (geocodeResult) {
        enrichedCity = geocodeResult.displayName;
    }

    return {
        lat,
        lng,
        city: enrichedCity,
        geocode: geocodeResult,
        snappedRoads: roadsResult || [],
        nearbyRoadNames: nearbyRoads,
        nearbyPlaces: placesResult || [],
        // Categorized summaries
        colleges: (placesResult || []).filter(p => p.category === 'Education'),
        landmarks: (placesResult || []).filter(p => p.category === 'Landmark'),
        transit: (placesResult || []).filter(p => p.category === 'Transit'),
    };
}

/**
 * Haversine formula — returns distance in meters between two coords.
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000; // Earth radius in meters
    const toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

module.exports = {
    geocodeAddress,
    reverseGeocode,
    reverseGeocodeDetailed,
    snapToRoads,
    nearbyPlaces,
    getLocationDetails,
    haversineDistance
};
