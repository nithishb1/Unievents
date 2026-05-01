const Event = require('../models/Event');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { haversineDistance } = require('../utils/geocode');

// @route   GET api/events
// @desc    Get all events with filters, search, and location-based sorting
// @access  Public
exports.getEvents = async (req, res) => {
    try {
        let query = {};
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        // Search
        if (req.query.search) {
            query.$or = [
                { title: { $regex: req.query.search, $options: 'i' } },
                { description: { $regex: req.query.search, $options: 'i' } },
                { category: { $regex: req.query.search, $options: 'i' } },
                { venue: { $regex: req.query.search, $options: 'i' } },
                { city: { $regex: req.query.search, $options: 'i' } }
            ];
        }

        // Category filter
        if (req.query.category && req.query.category !== 'All') {
            const categories = req.query.category.split(',');
            query.category = { $in: categories };
        }

        // Format filter
        if (req.query.format) query.format = req.query.format;

        // Date filter
        if (req.query.date) {
            const startDate = new Date(req.query.date);
            const endDate = new Date(req.query.date);
            endDate.setDate(endDate.getDate() + 1);
            query.date = { $gte: startDate, $lt: endDate };
        }

        // Status filter (upcoming only by default for student-facing)
        if (req.query.status === 'upcoming') {
            query.date = { ...query.date, $gte: now };
        } else if (req.query.status === 'completed') {
            query.date = { ...query.date, $lt: now };
        }

        let events = await Event.find(query).sort({ date: 1 });

        // Location-based filtering using Haversine
        if (req.query.lat && req.query.lng) {
            const userLat = parseFloat(req.query.lat);
            const userLng = parseFloat(req.query.lng);
            const radiusKm = parseFloat(req.query.radius) || 20; // Default 20km
            const radiusMeters = radiusKm * 1000;

            // Calculate distance for each event and filter
            events = events
                .map(event => {
                    const e = event.toObject();
                    if (e.latitude && e.longitude) {
                        e.distance = haversineDistance(userLat, userLng, e.latitude, e.longitude);
                    } else if (e.location && e.location.coordinates && e.location.coordinates.length === 2) {
                        const [lng, lat] = e.location.coordinates;
                        if (lat && lng) {
                            e.distance = haversineDistance(userLat, userLng, lat, lng);
                        }
                    }
                    return e;
                })
                .filter(e => {
                    // If radius is 0 or very large (>= 50000km), show all events
                    if (radiusKm >= 50000) return true;
                    // If event has no location, still include it but with no distance
                    if (e.distance === undefined) return true;
                    return e.distance <= radiusMeters;
                })
                .sort((a, b) => {
                    // Events with distance come first (sorted by proximity), then events without distance
                    if (a.distance !== undefined && b.distance !== undefined) return a.distance - b.distance;
                    if (a.distance !== undefined) return -1;
                    if (b.distance !== undefined) return 1;
                    return new Date(a.date) - new Date(b.date);
                });

            return res.json(events);
        }

        res.json(events);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   GET api/events/stats
// @desc    Get public stats (total, upcoming, completed, registrations)
// @access  Public
exports.getStats = async (req, res) => {
    try {
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const totalEvents = await Event.countDocuments();
        const upcoming = await Event.countDocuments({ date: { $gte: now } });
        const completed = await Event.countDocuments({ date: { $lt: now } });

        const regData = await Event.aggregate([
            { $group: { _id: null, total: { $sum: "$registrationsCount" } } }
        ]);
        const totalRegistrations = regData.length > 0 ? regData[0].total : 0;

        res.json({ totalEvents, upcoming, completed, totalRegistrations });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   GET api/events/:id
// @desc    Get event by ID
// @access  Public
exports.getEventById = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) return res.status(404).json({ msg: 'Event not found' });

        // Increment view count
        event.viewsCount += 1;
        await event.save();

        res.json(event);
    } catch (err) {
        console.error(err.message);
        if (err.kind === 'ObjectId') return res.status(404).json({ msg: 'Event not found' });
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   GET api/events/nearby
// @desc    Get nearby events using MongoDB geospatial or Haversine fallback
// @access  Public
exports.getNearbyEvents = async (req, res) => {
    try {
        const { lat, lng, radius, category } = req.query;

        if (!lat || !lng) {
            return res.status(400).json({ msg: 'Please provide lat and lng' });
        }

        const radiusMeters = parseInt(radius) || 20000; // Default 20km

        let query = {};
        if (category && category !== 'All') {
            query.category = category;
        }

        // Try MongoDB geospatial query first
        try {
            const geoEvents = await Event.find({
                ...query,
                location: {
                    $near: {
                        $geometry: {
                            type: "Point",
                            coordinates: [parseFloat(lng), parseFloat(lat)]
                        },
                        $maxDistance: radiusMeters
                    }
                }
            });
            return res.json(geoEvents);
        } catch (geoErr) {
            // Fallback to Haversine if 2dsphere index isn't available
            console.log('Geo query failed, using Haversine fallback');
        }

        // Haversine fallback
        let events = await Event.find(query);
        const userLat = parseFloat(lat);
        const userLng = parseFloat(lng);

        events = events
            .map(e => {
                const obj = e.toObject();
                if (obj.latitude && obj.longitude) {
                    obj.distance = haversineDistance(userLat, userLng, obj.latitude, obj.longitude);
                }
                return obj;
            })
            .filter(e => e.distance !== undefined && e.distance <= radiusMeters)
            .sort((a, b) => a.distance - b.distance);

        res.json(events);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   POST api/events
// @desc    Create a new event
// @access  Private (Admin)
exports.createEvent = async (req, res) => {
    try {
        const newEvent = new Event({
            ...req.body,
            createdBy: req.user.id
        });

        const event = await newEvent.save();

        // Mass Notification for all students
        const students = await User.find({ role: 'student' });
        const notifications = students.map(student => ({
            user: student._id,
            title: `New Event: ${event.title}`,
            message: `A new event has been posted in ${event.category}! Check it out now.`,
            type: 'event'
        }));

        if (notifications.length > 0) {
            await Notification.insertMany(notifications);
        }

        res.json(event);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   PUT api/events/:id
// @desc    Update an event
// @access  Private (Admin)
exports.updateEvent = async (req, res) => {
    try {
        let event = await Event.findById(req.params.id);
        if (!event) return res.status(404).json({ msg: 'Event not found' });

        event = await Event.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
        res.json(event);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   DELETE api/events/:id
// @desc    Delete an event
// @access  Private (Admin)
exports.deleteEvent = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) return res.status(404).json({ msg: 'Event not found' });

        await Event.findByIdAndDelete(req.params.id);
        res.json({ msg: 'Event removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   PUT api/events/:id/register
// @desc    Register for an event
// @access  Private
exports.registerEvent = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) return res.status(404).json({ msg: 'Event not found' });

        event.registrationsCount += 1;
        await event.save();

        const notification = new Notification({
            user: req.user.id,
            title: `Registered for ${event.title}`,
            message: `You have successfully registered for ${event.title}.`,
            type: 'event'
        });
        await notification.save();

        res.json({ msg: 'Registered successfully', event });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @route   PUT api/events/:id/save
// @desc    Save/Unsave event
// @access  Private
exports.saveEvent = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        const eventId = req.params.id;

        if (user.savedEvents.includes(eventId)) {
            user.savedEvents = user.savedEvents.filter(id => id.toString() !== eventId);
            await user.save();
            return res.json({ msg: 'Event unsaved', savedEvents: user.savedEvents });
        } else {
            user.savedEvents.push(eventId);
            await user.save();
            return res.json({ msg: 'Event saved', savedEvents: user.savedEvents });
        }
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};
