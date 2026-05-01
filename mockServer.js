const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Mock Data
const MOCK_USER_BASE = {
    _id: 'mock-user-id',
    name: 'Guest User',
    department: 'Computer Science',
    interests: ['AI', 'Web Dev'],
    savedEvents: []
};

let lastUserRole = 'admin'; // Default to admin for initial load if needed

const MOCK_EVENTS = [
    {
        _id: '1',
        title: 'Intro to Web Development',
        description: 'Learn the basics of HTML, CSS, and JS.',
        category: 'Workshop',
        date: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
        time: '10:00 AM',
        location: 'Room 304',
        organizer: 'Coding Club',
        image: 'https://images.unsplash.com/photo-1593720213428-28a5b9e94613?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80'
    },
    {
        _id: '2',
        title: 'AI in Healthcare Seminar',
        description: 'Discussing the future of AI in medicine.',
        category: 'Seminar',
        date: new Date(Date.now() + 172800000).toISOString(), // Day after tomorrow
        time: '2:00 PM',
        location: 'Auditorium',
        organizer: 'Health Dept',
        image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80'
    },
    {
        _id: '3',
        title: 'Annual Hackathon 2024',
        description: 'Build amazing projects in 24 hours.',
        category: 'Hackathon',
        date: new Date(Date.now() + 604800000).toISOString(), // Next week
        time: '9:00 AM',
        location: 'Main Hall',
        organizer: 'Tech Society',
        image: 'https://images.unsplash.com/photo-1504384764586-bb4cdc1707b0?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80'
    }
];

const MOCK_NOTIFS = [
    {
        _id: 'n1',
        title: 'Welcome!',
        message: 'Welcome to UniEvent. This is a preview mode.',
        read: false,
        createdAt: new Date().toISOString()
    }
];

// Mock API Routes
app.post('/api/auth/register', (req, res) => {
    const user = { ...MOCK_USER_BASE, ...req.body, role: 'student' };
    res.json({ token: 'mock-token', user });
});

app.post('/api/auth/login', (req, res) => {
    const { email, role } = req.body;
    // Use the role passed from frontend, otherwise fallback to email check
    const finalizedRole = role || (email.includes('admin') ? 'admin' : 'student');

    lastUserRole = finalizedRole; // Remember for /me
    const user = {
        ...MOCK_USER_BASE,
        email,
        name: finalizedRole === 'admin' ? 'Admin User' : 'Student User',
        role: finalizedRole
    };
    res.json({ token: 'mock-token', user });
});

app.get('/api/auth/me', (req, res) => {
    res.json({ ...MOCK_USER_BASE, role: lastUserRole, email: 'user@test.com' });
});

app.get('/api/events', (req, res) => {
    const { search, category } = req.query;
    let events = MOCK_EVENTS;
    if (category && category !== 'All') {
        events = events.filter(e => e.category === category);
    }
    res.json(events);
});

app.get('/api/events/:id', (req, res) => {
    const event = MOCK_EVENTS.find(e => e._id === req.params.id);
    if (event) res.json(event);
    else res.status(404).json({ msg: 'Event not found' });
});

app.put('/api/events/:id/register', (req, res) => res.json({ msg: 'Registered successfully (Mock)' }));
app.put('/api/events/:id/save', (req, res) => res.json({ msg: 'Event saved (Mock)' }));

app.get('/api/notifications', (req, res) => res.json(MOCK_NOTIFS));
app.put('/api/notifications/:id/read', (req, res) => res.json(MOCK_NOTIFS[0]));
app.put('/api/notifications/read-all', (req, res) => res.json({ msg: 'All read' }));

// --- Admin Mock Routes ---
app.post('/api/admin/events', (req, res) => {
    const newEvent = { ...req.body, _id: Date.now().toString(), registrationsCount: 0, viewsCount: 0 };
    MOCK_EVENTS.push(newEvent);
    res.json(newEvent);
});
app.get('/api/admin/events', (req, res) => res.json(MOCK_EVENTS));
app.put('/api/admin/events/:id', (req, res) => {
    const idx = MOCK_EVENTS.findIndex(e => e._id === req.params.id);
    if (idx !== -1) {
        MOCK_EVENTS[idx] = { ...MOCK_EVENTS[idx], ...req.body };
        res.json(MOCK_EVENTS[idx]);
    } else {
        res.status(404).json({ msg: 'Event not found' });
    }
});
app.delete('/api/admin/events/:id', (req, res) => {
    const idx = MOCK_EVENTS.findIndex(e => e._id === req.params.id);
    if (idx !== -1) {
        MOCK_EVENTS.splice(idx, 1);
        res.json({ msg: 'Event removed' });
    } else {
        res.status(404).json({ msg: 'Event not found' });
    }
});
app.get('/api/admin/analytics', (req, res) => {
    res.json({
        totalEvents: MOCK_EVENTS.length,
        upcomingEvents: MOCK_EVENTS.filter(e => new Date(e.date) > new Date()).length,
        completedEvents: MOCK_EVENTS.filter(e => new Date(e.date) <= new Date()).length,
        totalRegistrations: 125 // Fake count
    });
});

// Catch-all
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Mock Server running on port ${PORT}`));
