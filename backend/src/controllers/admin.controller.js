const adminService = require('../services/admin.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getAllTickets = asyncHandler(async (req, res) => {
  const result = await adminService.getAllTickets(req.query);
  return new ApiResponse(
    200,
    result.tickets,
    'All tickets retrieved successfully',
    result.pagination
  ).send(res);
});

const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await adminService.getTicketById(req.params.id);
  return new ApiResponse(200, ticket, 'Ticket details retrieved successfully').send(res);
});

const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await adminService.updateTicket(req.params.id, req.body, req.user);
  return new ApiResponse(200, ticket, 'Ticket updated successfully').send(res);
});

const assignTicket = asyncHandler(async (req, res) => {
  const ticket = await adminService.assignTicket(
    req.params.id,
    req.body.assignedTo,
    req.user
  );
  return new ApiResponse(200, ticket, 'Ticket assigned successfully').send(res);
});

const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getDashboardStats();
  return new ApiResponse(200, stats, 'Dashboard statistics retrieved successfully').send(res);
});

const getAdmins = asyncHandler(async (req, res) => {
  const admins = await adminService.getAdmins();
  return new ApiResponse(200, admins, 'Administrators retrieved successfully').send(res);
});

module.exports = {
  getAllTickets,
  getTicketById,
  updateTicket,
  assignTicket,
  getDashboardStats,
  getAdmins,
};
