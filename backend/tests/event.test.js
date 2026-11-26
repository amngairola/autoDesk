const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const ActivityLog = require('../src/models/ActivityLog');
const Notification = require('../src/models/Notification');
const generateToken = require('../src/utils/generateToken');

// Helper to wait briefly for asynchronous event listener execution
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Event-Driven Architecture & Listeners', () => {
  let user, token;
  let admin, adminToken;

  beforeEach(async () => {
    user = await User.create({
      name: 'Event Customer',
      email: 'eventuser@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    token = generateToken({ id: user._id, role: user.role });

    admin = await User.create({
      name: 'Event Admin',
      email: 'eventadmin@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = generateToken({ id: admin._id, role: admin.role });
  });

  it('1. Ticket creation should emit event, create ActivityLog, and notify administrators', async () => {
    const res = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Event Driven Test Ticket',
        description: 'Verifying that ActivityLog and Admin Notification are produced.',
        category: 'TECHNICAL',
        priority: 'HIGH',
      });

    expect(res.status).toBe(201);
    const ticketId = res.body.data._id;

    // Allow event listener tick to persist
    await sleep(80);

    // Verify ActivityLog was generated
    const log = await ActivityLog.findOne({ ticket: ticketId, action: 'TICKET_CREATED' });
    expect(log).not.toBeNull();
    expect(log.actor.toString()).toBe(user._id.toString());
    expect(log.details.title).toBe('Event Driven Test Ticket');

    // Verify Notification was generated for Admin
    const notification = await Notification.findOne({
      recipient: admin._id,
      ticket: ticketId,
      type: 'TICKET_CREATED',
    });
    expect(notification).not.toBeNull();
    expect(notification.isRead).toBe(false);
  });

  it('2. Status change by admin should create ActivityLog and notify ticket owner', async () => {
    const ticket = await Ticket.create({
      title: 'Ticket for Status Transition',
      description: 'Verifying statusChanged event listener side effects.',
      category: 'GENERAL',
      priority: 'MEDIUM',
      status: 'OPEN',
      createdBy: user._id,
    });

    const res = await request(app)
      .patch(`/api/admin/tickets/${ticket._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'IN_PROGRESS' });

    expect(res.status).toBe(200);

    await sleep(80);

    // Check STATUS_CHANGED ActivityLog
    const log = await ActivityLog.findOne({ ticket: ticket._id, action: 'STATUS_CHANGED' });
    expect(log).not.toBeNull();
    expect(log.details.oldStatus).toBe('OPEN');
    expect(log.details.newStatus).toBe('IN_PROGRESS');

    // Check Notification for ticket owner (user)
    const notification = await Notification.findOne({
      recipient: user._id,
      ticket: ticket._id,
      type: 'STATUS_UPDATED',
    });
    expect(notification).not.toBeNull();
  });

  it('3. Comment added by user should create ActivityLog and notify administrators', async () => {
    const ticket = await Ticket.create({
      title: 'Ticket for Comment Notification',
      description: 'Testing commentAdded event listener triggers.',
      category: 'BILLING',
      priority: 'MEDIUM',
      status: 'OPEN',
      createdBy: user._id,
    });

    const res = await request(app)
      .post(`/api/tickets/${ticket._id}/comments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'User response to prompt notification.' });

    expect(res.status).toBe(201);

    await sleep(80);

    // Check COMMENT_ADDED ActivityLog
    const log = await ActivityLog.findOne({ ticket: ticket._id, action: 'COMMENT_ADDED' });
    expect(log).not.toBeNull();
    expect(log.actor.toString()).toBe(user._id.toString());

    // Check Admin notification
    const notification = await Notification.findOne({
      recipient: admin._id,
      ticket: ticket._id,
      type: 'NEW_COMMENT',
    });
    expect(notification).not.toBeNull();
  });

  it('4. Resolving a ticket should create TICKET_RESOLVED log and notification', async () => {
    const ticket = await Ticket.create({
      title: 'Ticket to be resolved',
      description: 'Testing resolution event workflow.',
      category: 'OTHER',
      priority: 'LOW',
      status: 'IN_PROGRESS',
      createdBy: user._id,
    });

    const res = await request(app)
      .patch(`/api/admin/tickets/${ticket._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED' });

    expect(res.status).toBe(200);

    await sleep(80);

    const log = await ActivityLog.findOne({ ticket: ticket._id, action: 'TICKET_RESOLVED' });
    expect(log).not.toBeNull();

    const notification = await Notification.findOne({
      recipient: user._id,
      ticket: ticket._id,
      type: 'TICKET_RESOLVED',
    });
    expect(notification).not.toBeNull();
  });
});
