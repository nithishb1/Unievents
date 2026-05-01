const dotenv = require('dotenv');
dotenv.config(); // Load .env FIRST before any other module reads process.env

const express = require('express');
const cors = require('cors');
const https = require('https');
const connectDB = require('./back_end/config/db');
const { reverseGeocode, snapToRoads, nearbyPlaces, getLocationDetails } = require('./back_end/utils/geocode');


const app = express();

// Middleware
app.use(express.json());
app.use(cors());
app.use(express.static('public'));

// Connect to Database
connectDB();

// Routes
app.use('/api/auth', require('./back_end/routes/authRoutes'));
app.use('/api/events', require('./back_end/routes/eventRoutes'));
app.use('/api/admin', require('./back_end/routes/adminRoutes'));
app.use('/api/notifications', require('./back_end/routes/notificationRoutes'));

// ──────────────────────────────────────────────────────────
// Location API Proxy endpoints — API key kept server-side
// ──────────────────────────────────────────────────────────

// 1) Basic reverse geocode (legacy compatibility)
app.get('/api/geocode/reverse', async (req, res) => {
    try {
        const { lat, lng } = req.query;
        if (!lat || !lng) return res.status(400).json({ msg: 'lat and lng are required' });
        const city = await reverseGeocode(parseFloat(lat), parseFloat(lng));
        res.json({ city: city || 'Unknown Location', lat: parseFloat(lat), lng: parseFloat(lng) });
    } catch (err) {
        console.error('Reverse geocode error:', err.message);
        res.json({ city: 'Unknown Location', lat: parseFloat(req.query.lat), lng: parseFloat(req.query.lng) });
    }
});

// 2) Roads API — Snap coordinates to nearest road
app.get('/api/location/roads', async (req, res) => {
    try {
        const { lat, lng } = req.query;
        if (!lat || !lng) return res.status(400).json({ msg: 'lat and lng are required' });
        const snapped = await snapToRoads(parseFloat(lat), parseFloat(lng));
        res.json({ snappedPoints: snapped || [] });
    } catch (err) {
        console.error('Roads API error:', err.message);
        res.json({ snappedPoints: [] });
    }
});

// 3) Places API — Nearby detailed places
app.get('/api/location/nearby', async (req, res) => {
    try {
        const { lat, lng, radius = 3000, type } = req.query;
        if (!lat || !lng) return res.status(400).json({ msg: 'lat and lng are required' });
        const places = await nearbyPlaces(
            parseFloat(lat),
            parseFloat(lng),
            parseInt(radius),
            type || null
        );
        res.json({ places });
    } catch (err) {
        console.error('Nearby places error:', err.message);
        res.json({ places: [] });
    }
});

// 4) Combined location details — geocode + roads + nearby places in one call
app.get('/api/location/details', async (req, res) => {
    try {
        const { lat, lng } = req.query;
        if (!lat || !lng) return res.status(400).json({ msg: 'lat and lng are required' });
        const details = await getLocationDetails(parseFloat(lat), parseFloat(lng));
        res.json(details || { city: 'Unknown Location', lat: parseFloat(lat), lng: parseFloat(lng) });
    } catch (err) {
        console.error('Location details error:', err.message);
        res.json({ city: 'Unknown Location', lat: parseFloat(req.query.lat), lng: parseFloat(req.query.lng) });
    }
});

// 5) Location search proxy for Nominatim queries
app.get('/api/location/search', async (req, res) => {
    try {
        const { q, limit = 8 } = req.query;
        if (!q || !q.trim()) {
            return res.status(400).json({ msg: 'Search query is required' });
        }

        const params = new URLSearchParams({
            q: q.trim(),
            format: 'json',
            addressdetails: '1',
            limit: String(limit),
            countrycodes: 'in',
            'accept-language': 'en'
        });

        const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
        const request = https.get(url, {
            headers: {
                'User-Agent': 'UniEvent/1.0 (https://unievent.example.com)',
                'Accept': 'application/json',
                'Referer': 'http://localhost:5000'
            }
        }, (response) => {
            let raw = '';
            response.on('data', (chunk) => raw += chunk);
            response.on('end', () => {
                if (response.statusCode !== 200) {
                    console.error('Nominatim proxy status', response.statusCode, raw.slice(0, 200));
                    return res.json([]);
                }
                try {
                    const data = JSON.parse(raw || '[]');
                    return res.json(Array.isArray(data) ? data : []);
                } catch (parseErr) {
                    console.error('Nominatim proxy parse error:', parseErr.message);
                    return res.json([]);
                }
            });
        });

        request.on('error', (err) => {
            console.error('Nominatim proxy request failed:', err.message);
            res.json([]);
        });
    } catch (err) {
        console.error('Location search proxy error:', err.message);
        res.json([]);
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
