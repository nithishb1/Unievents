const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const {
    getEvents,
    getEventById,
    getStats,
    createEvent,
    updateEvent,
    deleteEvent,
    registerEvent,
    saveEvent,
    getNearbyEvents
} = require('../controllers/eventController');

// Public routes
router.get('/', getEvents);
router.get('/stats', getStats);
router.get('/nearby', getNearbyEvents);
router.get('/:id', getEventById);

// Protected routes
router.post('/', [authMiddleware, adminMiddleware], createEvent);
router.put('/:id', [authMiddleware, adminMiddleware], updateEvent);
router.delete('/:id', [authMiddleware, adminMiddleware], deleteEvent);
router.put('/:id/register', authMiddleware, registerEvent);
router.put('/:id/save', authMiddleware, saveEvent);

module.exports = router;
