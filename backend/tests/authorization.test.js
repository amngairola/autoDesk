const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const generateToken = require('../src/utils/generateToken');

describe('Authorization & RBAC API Tests', () => {
  let userA, tokenA;
  let userB, tokenB;
  let adminUser, adminToken;
  let ticketUserA;

  beforeEach(async () => {
    // 1. Create Regular User A
    userA = await User.create({
      name: 'User Alpha',
      email: 'alpha@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenA = generateToken({ id: userA._id, role: userA.role });

    // 2. Create Regular User B
    userB = await User.create({
      name: 'User Beta',
      email: 'beta@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenB = generateToken({ id: userB._id, role: userB.role });

    // 3. Create Admin User
    adminUser = await User.create({
      name: 'Admin Boss',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
      role: 'ADMIN',
    });
    adminToken = generateToken({ id: adminUser._id, role: adminUser.role });

    // 4. Create a ticket belonging to User A
    ticketUserA = await Ticket.create({
      title: 'Ticket belonging to User A',
      description: 'Detailed description of ticket owned by User A only.',
      category: 'TECHNICAL',
      priority: 'HIGH',
      status: 'OPEN',
      createdBy: userA._id,
    });
  });

  describe('Role-Based Route Restrictions', () => {
    it('regular user should be forbidden (403) from accessing admin routes', async () => {
      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/insufficient permissions|forbidden/i);
    });

    it('admin user should be allowed (200) to access admin dashboard', async () => {
      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overview).toBeDefined();
    });
  });

  describe('Ticket Ownership & IDOR Protection', () => {
    it('user A can access their own ticket', async () => {
      const res = await request(app)
        .get(`/api/tickets/${ticketUserA._id}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(ticketUserA.title);
    });

    it('user B cannot access user A ticket (returns 404 to prevent resource enumeration)', async () => {
      const res = await request(app)
        .get(`/api/tickets/${ticketUserA._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('user B cannot update user A ticket (returns 404)', async () => {
      const res = await request(app)
        .patch(`/api/tickets/${ticketUserA._id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ title: 'Malicious Update Attempt' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);

      // Verify DB unchanged
      const unchanged = await Ticket.findById(ticketUserA._id);
      expect(unchanged.title).toBe(ticketUserA.title);
    });

    it('admin can access tickets created by any user', async () => {
      const res = await request(app)
        .get(`/api/admin/tickets/${ticketUserA._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(ticketUserA.title);
    });
  });
});
