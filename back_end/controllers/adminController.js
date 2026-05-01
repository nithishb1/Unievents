const Event = require('../models/Event');
const User = require('../models/User');
const { geocodeAddress } = require('../utils/geocode');

// @desc    Create a new event
// @route   POST /api/admin/events
// @access  Admin
exports.createEvent = async (req, res) => {
    try {
        const eventData = { ...req.body, createdBy: req.user.id };

        // Auto-geocode if venue/city provided but no lat/lng
        if (!eventData.latitude && !eventData.longitude) {
            const address = [eventData.venue, eventData.city, eventData.state].filter(Boolean).join(', ');
            if (address) {
                const coords = await geocodeAddress(address);
                if (coords) {
                    eventData.latitude = coords.lat;
                    eventData.longitude = coords.lng;
                }
            }
        }

        // Parse domain from comma-separated string if needed
        if (typeof eventData.domain === 'string') {
            eventData.domain = eventData.domain.split(',').map(s => s.trim()).filter(Boolean);
        }

        const newEvent = new Event(eventData);
        const event = await newEvent.save();
        res.json(event);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @desc    Get all events (Admin view)
// @route   GET /api/admin/events
// @access  Admin
exports.getAllEvents = async (req, res) => {
    try {
        const events = await Event.find().sort({ date: 1 });
        res.json(events);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @desc    Update an event
// @route   PUT /api/admin/events/:id
// @access  Admin
exports.updateEvent = async (req, res) => {
    try {
        let event = await Event.findById(req.params.id);
        if (!event) return res.status(404).json({ msg: 'Event not found' });

        const updateData = { ...req.body };

        // Parse domain from comma-separated string if needed
        if (typeof updateData.domain === 'string') {
            updateData.domain = updateData.domain.split(',').map(s => s.trim()).filter(Boolean);
        }

        // Auto-geocode on update if venue/city changed but no lat/lng provided
        if (!updateData.latitude && !updateData.longitude) {
            const address = [updateData.venue || event.venue, updateData.city || event.city, updateData.state || event.state].filter(Boolean).join(', ');
            if (address) {
                const coords = await geocodeAddress(address);
                if (coords) {
                    updateData.latitude = coords.lat;
                    updateData.longitude = coords.lng;
                }
            }
        }

        event = await Event.findByIdAndUpdate(req.params.id, { $set: updateData }, { new: true, runValidators: true });
        res.json(event);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @desc    Delete an event
// @route   DELETE /api/admin/events/:id
// @access  Admin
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

// @desc    Get Analytics stats
// @route   GET /api/admin/analytics
// @access  Admin
exports.getAnalytics = async (req, res) => {
    try {
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const totalEvents = await Event.countDocuments();
        const upcomingEvents = await Event.countDocuments({ date: { $gte: now } });
        const completedEvents = await Event.countDocuments({ date: { $lt: now } });

        const registrationData = await Event.aggregate([
            { $group: { _id: null, total: { $sum: "$registrationsCount" } } }
        ]);
        const totalRegistrations = registrationData.length > 0 ? registrationData[0].total : 0;

        res.json({
            totalEvents,
            upcomingEvents,
            completedEvents,
            totalRegistrations
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};

// @desc    Get category distribution for charts
// @route   GET /api/admin/analytics/categories
// @access  Admin
exports.getCategoryStats = async (req, res) => {
    try {
        const categoryData = await Event.aggregate([
            { $group: { _id: "$category", count: { $sum: 1 } } },
            { $sort: { count: -1 } }
        ]);

        const registrationData = await Event.aggregate([
            { $group: { _id: "$category", totalRegistrations: { $sum: "$registrationsCount" } } },
            { $sort: { totalRegistrations: -1 } }
        ]);

        res.json({
            categories: categoryData.map(c => ({ category: c._id, count: c.count })),
            registrations: registrationData.map(r => ({ category: r._id, totalRegistrations: r.totalRegistrations }))
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
};
