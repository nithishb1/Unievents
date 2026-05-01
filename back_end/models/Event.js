const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    domain: { type: [String], default: [] },

    // Date & Time
    date: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    registrationDeadline: { type: Date },

    // Location
    mode: { type: String, enum: ['Offline', 'Online'], default: 'Offline' },
    venue: { type: String },
    meetingLink: { type: String },
    city: { type: String },
    state: { type: String },

    // Scalar lat/lng for easy use
    latitude: { type: Number },
    longitude: { type: Number },

    // GeoJSON for MongoDB geospatial queries
    location: {
        type: {
            type: String,
            enum: ['Point'],
            default: 'Point'
        },
        coordinates: {
            type: [Number], // [longitude, latitude]
            required: false
        },
        address: String,
        city: String
    },

    // Organizer
    organizerName: { type: String, required: true },
    organizerEmail: { type: String },
    organizerContact: { type: String },

    // Media
    bannerImage: { type: String, default: '' },
    brochure: { type: String },

    // Registration
    registrationLink: { type: String },
    maxParticipants: { type: Number },

    // Meta
    tags: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: ['Upcoming', 'Completed', 'Draft'], default: 'Upcoming' },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    registrationsCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },

    // Extended fields
    price: { type: Number, default: 0 },
    format: { type: String, enum: ['Virtual', 'Hybrid', 'In-Person'], default: 'In-Person' },
    speakers: [{
        name: String,
        role: String,
        company: String,
        avatar: String
    }],
    schedule: [{
        day: String,
        date: String,
        title: String,
        type: { type: String },
        description: String,
        speakers: [String]
    }],
    faqs: [{
        question: String,
        answer: String
    }],

    createdAt: { type: Date, default: Date.now }
});

// Pre-save: sync scalar lat/lng into GeoJSON location.coordinates
EventSchema.pre('save', function (next) {
    if (this.latitude && this.longitude && (this.latitude !== 0 || this.longitude !== 0)) {
        this.location = {
            type: 'Point',
            coordinates: [this.longitude, this.latitude],
            address: this.venue || '',
            city: this.city || ''
        };
    } else {
        // Clear location if no valid coordinates
        this.location = undefined;
    }

    // Auto-compute status based on date
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const eventDate = new Date(this.date);
    eventDate.setHours(0, 0, 0, 0);

    if (eventDate < now) {
        this.status = 'Completed';
    } else {
        if (this.status !== 'Draft') {
            this.status = 'Upcoming';
        }
    }

    next();
});

EventSchema.index({ location: '2dsphere' }, { sparse: true });

module.exports = mongoose.model('Event', EventSchema);
