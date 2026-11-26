const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');
const ActivityLog = require('../src/models/ActivityLog');
const Notification = require('../src/models/Notification');
const generateToken = require('../src/utils/generateToken');
const appEventEmitter = require('../src/events/eventEmitter');
const { registerTicketEventListeners } = require('../src/events/ticket.listeners');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Security, Edge Cases & Consistency Audit Suite', () => {
  let userA, tokenA;
  let userB, tokenB;
  let admin, adminToken;

  beforeEach(async () => {
    userA = await User.create({
      name: 'Victim User',
      email: 'victim@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenA = generateToken({ id: userA._id, role: userA.role });

    userB = await User.create({
      name: 'Attacker User',
      email: 'attacker@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenB = generateToken({ id: userB._id, role: userB.role });

    admin = await User.create({
      name: 'System Admin',
      email: 'rootadmin@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = generateToken({ id: admin._id, role: admin.role });
  });

  describe('1. Privilege Escalation Prevention', () => {
    it('should reject or neutralize attempted role injection during public registration', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Privilege Escalation Tester',
          email: 'escalate@example.com',
          password: 'Password123!',
          role: 'ADMIN', // Injection attempt
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('USER');

      // Verify database record is USER
      const createdUser = await User.findOne({ email: 'escalate@example.com' });
      expect(createdUser.role).toBe('USER');

      // Verify the resulting token cannot access admin routes
      const adminRes = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${res.body.data.token}`);

      expect(adminRes.status).toBe(403);
    });
  });

  describe('2. Cross-User Notification Isolation', () => {
    let notificationForA;

    beforeEach(async () => {
      const ticket = await Ticket.create({
        title: 'User A Ticket',
        description: 'Description of ticket belonging to User A.',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'OPEN',
        createdBy: userA._id,
      });

      notificationForA = await Notification.create({
        recipient: userA._id,
        ticket: ticket._id,
        message: 'Notification meant strictly for User A',
        type: 'STATUS_UPDATED',
        isRead: false,
      });
    });

    it('User B cannot view User A notifications via GET /api/notifications', async () => {
      const res = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(200);
      expect(res.body.data.notifications.length).toBe(0);
      expect(res.body.data.unreadCount).toBe(0);
    });

    it('User B cannot mark User A notification as read (returns 404 Not Found)', async () => {
      const res = await request(app)
        .patch(`/api/notifications/${notificationForA._id}/read`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);

      // Verify notification remains unread in database
      const unchanged = await Notification.findById(notificationForA._id);
      expect(unchanged.isRead).toBe(false);
    });
  });

  describe('3. Unauthorized Status Updates', () => {
    it('regular user cannot alter ticket status via user PATCH endpoint (blocked by validator)', async () => {
      const ticket = await Ticket.create({
        title: 'Status Update Probe',
        description: 'Attempting to change status from user endpoint.',
        category: 'GENERAL',
        priority: 'LOW',
        status: 'OPEN',
        createdBy: userA._id,
      });

      const res = await request(app)
        .patch(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'RESOLVED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);

      // Verify DB status remained OPEN
      const check = await Ticket.findById(ticket._id);
      expect(check.status).toBe('OPEN');
    });

    it('regular user cannot call admin ticket update endpoint (403 Forbidden)', async () => {
      const ticket = await Ticket.create({
        title: 'Admin Endpoint Probe',
        description: 'Attempting to call admin endpoint with regular token.',
        category: 'GENERAL',
        priority: 'LOW',
        status: 'OPEN',
        createdBy: userA._id,
      });

      const res = await request(app)
        .patch(`/api/admin/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'IN_PROGRESS' });

      expect(res.status).toBe(403);
    });
  });

  describe('4. Status Validation & Updates', () => {
    it('should reject invalid status values that violate schema enums', async () => {
      const ticket = await Ticket.create({
        title: 'Validation Ticket',
        description: 'Ticket to test status enum validation.',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'OPEN',
        createdBy: userA._id,
      });

      // Attempt to set an invalid status
      const res = await request(app)
        .patch(`/api/admin/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'INVALID_STATUS_VALUE' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);

      // Valid update by admin
      const validRes = await request(app)
        .patch(`/api/admin/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'IN_PROGRESS' });

      expect(validRes.status).toBe(200);
      expect(validRes.body.data.status).toBe('IN_PROGRESS');
    });
  });

  describe('5. Ticket Deletion Cascading & Audit Consistency', () => {
    it('deleting an OPEN ticket should remove dangling comments and notifications while preserving ActivityLog', async () => {
      // 1. Create ticket
      const ticket = await Ticket.create({
        title: 'Deletable Ticket',
        description: 'Ticket with comments and notifications to test cascading.',
        category: 'TECHNICAL',
        priority: 'HIGH',
        status: 'OPEN',
        createdBy: userA._id,
      });

      // 2. Create associated comments
      await Comment.create({
        ticket: ticket._id,
        author: userA._id,
        message: 'Comment 1 on deletable ticket',
      });
      await Comment.create({
        ticket: ticket._id,
        author: admin._id,
        message: 'Comment 2 on deletable ticket',
      });

      // 3. Create associated notification
      await Notification.create({
        recipient: userA._id,
        ticket: ticket._id,
        message: 'Notification referencing deletable ticket',
        type: 'NEW_COMMENT',
      });

      // 4. Delete the ticket as owner
      const res = await request(app)
        .delete(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);

      // Verify ticket removed
      const checkTicket = await Ticket.findById(ticket._id);
      expect(checkTicket).toBeNull();

      // Verify associated comments removed
      const remainingComments = await Comment.find({ ticket: ticket._id });
      expect(remainingComments.length).toBe(0);

      // Verify associated notifications removed
      const remainingNotifications = await Notification.find({ ticket: ticket._id });
      expect(remainingNotifications.length).toBe(0);

      await sleep(80);

      // Verify ActivityLog preserves the TICKET_DELETED record
      const deletionLog = await ActivityLog.findOne({
        ticket: ticket._id,
        action: 'TICKET_DELETED',
      });
      expect(deletionLog).not.toBeNull();
      expect(deletionLog.details.title).toBe('Deletable Ticket');
    });
  });

  describe('6. Event Listener Fault Tolerance', () => {
    it('listener failure should not crash the process or cause ticket operations to fail', async () => {
      // Attach a faulty listener that throws
      const faultyHandler = () => {
        throw new Error('Simulated listener catastrophic failure');
      };
      appEventEmitter.on('ticket.created', faultyHandler);

      try {
        const res = await request(app)
          .post('/api/tickets')
          .set('Authorization', `Bearer ${tokenA}`)
          .send({
            title: 'Fault Tolerant Ticket Submission',
            description: 'Ensuring HTTP 201 is returned even if secondary listener fails.',
            category: 'OTHER',
            priority: 'LOW',
          });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.title).toBe('Fault Tolerant Ticket Submission');
      } finally {
        // Always clean up faulty handler so subsequent tests are not affected
        appEventEmitter.removeListener('ticket.created', faultyHandler);
      }
    });
  });

  describe('7. Duplicate Event Listener Prevention (Idempotency)', () => {
    it('registerTicketEventListeners should be idempotent and not register multiple listeners', async () => {
      // Call registration multiple times
      registerTicketEventListeners();
      registerTicketEventListeners();
      registerTicketEventListeners();

      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: 'Single Notification Verification',
          description: 'Verifying listeners do not double execute.',
          category: 'GENERAL',
          priority: 'MEDIUM',
        });

      expect(res.status).toBe(201);
      const ticketId = res.body.data._id;

      await sleep(100);

      // Check ActivityLog count for TICKET_CREATED
      const logs = await ActivityLog.find({ ticket: ticketId, action: 'TICKET_CREATED' });
      expect(logs.length).toBe(1);

      // Check Notifications created for admin
      const notifications = await Notification.find({ ticket: ticketId, type: 'TICKET_CREATED' });
      expect(notifications.length).toBe(1);
    });
  });
});
