const authService = require('../services/auth.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const result = await authService.register({ name, email, password });
  return new ApiResponse(201, result, 'User registered successfully').send(res);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });
  return new ApiResponse(200, result, 'Login successful').send(res);
});

const getMe = asyncHandler(async (req, res) => {
  return new ApiResponse(200, { user: req.user }, 'User profile retrieved successfully').send(res);
});

module.exports = {
  register,
  login,
  getMe,
};
