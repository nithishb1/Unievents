const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const admin = require('../middleware/adminMiddleware');
const {
    createEvent,
    getAllEvents,
    updateEvent,
    deleteEvent,
    getAnalytics,
    getCategoryStats
} = require('../controllers/adminController');

// All routes are protected by Auth and Admin middleware
router.use(auth, admin);

router.post('/events', createEvent);
router.get('/events', getAllEvents);
router.put('/events/:id', updateEvent);
router.delete('/events/:id', deleteEvent);
router.get('/analytics', getAnalytics);
router.get('/analytics/categories', getCategoryStats);

module.exports = router;
