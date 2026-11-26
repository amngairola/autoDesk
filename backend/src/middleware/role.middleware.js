const ApiError = require('../utils/ApiError');

/**
 * Role-based access control middleware
 * @param {...string} allowedRoles - e.g. 'ADMIN'
 */
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Access forbidden: requires role [${allowedRoles.join(', ')}]`)
      );
    }

    next();
  };
};

module.exports = {
  requireRole,
};
