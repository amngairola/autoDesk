const ticketService = require('../services/ticket.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const createTicket = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicket(req.body, req.user);
  return new ApiResponse(201, ticket, 'Ticket created successfully').send(res);
});

const getUserTickets = asyncHandler(async (req, res) => {
  const result = await ticketService.getUserTickets(req.user, req.query);
  return new ApiResponse(
    200,
    result.tickets,
    'Tickets retrieved successfully',
    result.pagination
  ).send(res);
});

const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await ticketService.getTicketById(req.params.id, req.user);
  return new ApiResponse(200, ticket, 'Ticket details retrieved successfully').send(res);
});

const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateUserTicket(req.params.id, req.body, req.user);
  return new ApiResponse(200, ticket, 'Ticket updated successfully').send(res);
});

const deleteTicket = asyncHandler(async (req, res) => {
  const result = await ticketService.deleteUserTicket(req.params.id, req.user);
  return new ApiResponse(200, result, 'Ticket deleted successfully').send(res);
});

const getTicketActivity = asyncHandler(async (req, res) => {
  const activities = await ticketService.getTicketActivity(req.params.id, req.user);
  return new ApiResponse(200, activities, 'Ticket activity history retrieved successfully').send(res);
});

module.exports = {
  createTicket,
  getUserTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  getTicketActivity,
};
