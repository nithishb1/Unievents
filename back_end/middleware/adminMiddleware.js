const User = require('../models/User');

const adminMiddleware = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(403).json({ msg: 'Access denied: Admins only' });
        }

        // If role is in token, use it for checking
        if (req.user.role === 'admin') {
            return next();
        }

        // Fallback: check database for older tokens that lack the role payload
        const user = await User.findById(req.user.id);
        if (user && user.role === 'admin') {
            req.user.role = 'admin'; // Attach for subsequent middlewares
            return next();
        }

        res.status(403).json({ msg: 'Access denied: Admins only' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error in admin validation');
    }
};

module.exports = adminMiddleware;
