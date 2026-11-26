const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Validates request against express-validator rules
 */
const validate = (validations) => {
  return async (req, res, next) => {
    // Run all validations
    for (const validation of validations) {
      const result = await validation.run(req);
      if (result.errors.length) break;
    }

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    const formattedErrors = errors.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
      value: err.value,
    }));

    return next(
      new ApiError(400, 'Request validation failed', formattedErrors)
    );
  };
};

module.exports = {
  validate,
};
