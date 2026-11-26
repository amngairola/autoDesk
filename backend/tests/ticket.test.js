const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const generateToken = require('../src/utils/generateToken');

describe('Ticket Management API', () => {
  let user, token;
  let admin, adminToken;

  beforeEach(async () => {
    user = await User.create({
      name: 'Regular Customer',
      email: 'customer@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    token = generateToken({ id: user._id, role: user.role });

    admin = await User.create({
      name: 'System Admin',
      email: 'supportadmin@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = generateToken({ id: admin._id, role: admin.role });
  });

  describe('POST /api/tickets', () => {
    it('should create a new ticket with default OPEN status and MEDIUM priority', async () => {
      const payload = {
        title: 'Billing Inquiry for October Statement',
        description: 'I would like to request an itemized invoice for the previous month billing cycle.',
        category: 'BILLING',
      };

      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${token}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(payload.title);
      expect(res.body.data.status).toBe('OPEN');
      expect(res.body.data.priority).toBe('MEDIUM');
      expect(res.body.data.createdBy._id).toBe(user._id.toString());
    });

    it('should reject invalid ticket creation payload (validation checks)', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Hi', // too short (<3)
          description: 'Too short', // too short (<10)
          category: 'INVALID_CAT', // invalid enum
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.length).toBeGreaterThan(0);
    });
  });

  describe('PATCH & DELETE /api/tickets/:id (User Operations)', () => {
    let ticket;

    beforeEach(async () => {
      ticket = await Ticket.create({
        title: 'Initial Ticket Title',
        description: 'Initial description that has more than ten characters.',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'OPEN',
        createdBy: user._id,
      });
    });

    it('should allow user to update title, description, and category while OPEN', async () => {
      const res = await request(app)
        .patch(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated Ticket Title',
          description: 'Updated ticket description with sufficient length.',
          category: 'GENERAL',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Updated Ticket Title');
      expect(res.body.data.category).toBe('GENERAL');
    });

    it('should disallow user from updating status or priority via user endpoint', async () => {
      const res = await request(app)
        .patch(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          status: 'RESOLVED',
          priority: 'URGENT',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should allow user to delete ticket while in OPEN status', async () => {
      const res = await request(app)
        .delete(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const check = await Ticket.findById(ticket._id);
      expect(check).toBeNull();
    });

    it('should reject deletion if ticket is already IN_PROGRESS or RESOLVED', async () => {
      ticket.status = 'IN_PROGRESS';
      await ticket.save();

      const res = await request(app)
        .delete(`/api/tickets/${ticket._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/can only be deleted while in OPEN status/i);
    });
  });

  describe('Admin Ticket Operations & Filtering', () => {
    beforeEach(async () => {
      // Create a batch of tickets
      await Ticket.insertMany([
        {
          title: 'Ticket One Technical Urgent',
          description: 'Detailed description for first ticket.',
          category: 'TECHNICAL',
          priority: 'URGENT',
          status: 'OPEN',
          createdBy: user._id,
        },
        {
          title: 'Ticket Two Billing Low',
          description: 'Detailed description for second ticket.',
          category: 'BILLING',
          priority: 'LOW',
          status: 'RESOLVED',
          createdBy: user._id,
        },
        {
          title: 'Ticket Three General High',
          description: 'Detailed description for third ticket.',
          category: 'GENERAL',
          priority: 'HIGH',
          status: 'IN_PROGRESS',
          createdBy: user._id,
        },
      ]);
    });

    it('should filter tickets by status and priority', async () => {
      const res = await request(app)
        .get('/api/admin/tickets?status=RESOLVED&priority=LOW')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].title).toContain('Ticket Two');
    });

    it('should support pagination structure', async () => {
      const res = await request(app)
        .get('/api/admin/tickets?page=1&limit=2')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(2);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.total).toBe(3);
      expect(res.body.pagination.totalPages).toBe(2);
    });

    it('should allow admin to update ticket status and priority', async () => {
      const target = await Ticket.findOne({ status: 'OPEN' });

      const res = await request(app)
        .patch(`/api/admin/tickets/${target._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'IN_PROGRESS',
          priority: 'URGENT',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('IN_PROGRESS');
      expect(res.body.data.priority).toBe('URGENT');
    });
  });
});
