const jwt = require('jsonwebtoken');

/**
 * Generate signed JWT token
 * @param {Object} payload - { id: user._id, role: user.role }
 * @returns {string} Signed JWT
 */
const generateToken = (payload) => {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET || 'fallback_secret_for_development_mode_only',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

module.exports = generateToken;
