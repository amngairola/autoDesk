const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');
const generateToken = require('../src/utils/generateToken');

describe('Comments API', () => {
  let userA, tokenA;
  let userB, tokenB;
  let admin, adminToken;
  let ticket;

  beforeEach(async () => {
    userA = await User.create({
      name: 'User A',
      email: 'a@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenA = generateToken({ id: userA._id, role: userA.role });

    userB = await User.create({
      name: 'User B',
      email: 'b@example.com',
      password: 'Password123!',
      role: 'USER',
    });
    tokenB = generateToken({ id: userB._id, role: userB.role });

    admin = await User.create({
      name: 'Admin User',
      email: 'admincomment@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    adminToken = generateToken({ id: admin._id, role: admin.role });

    ticket = await Ticket.create({
      title: 'Support request with comments',
      description: 'Ticket created by user A for commenting tests.',
      category: 'TECHNICAL',
      priority: 'MEDIUM',
      status: 'OPEN',
      createdBy: userA._id,
    });
  });

  describe('POST /api/tickets/:id/comments', () => {
    it('should allow ticket owner to add a comment', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/comments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ message: 'Here is additional diagnostic log information.' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe('Here is additional diagnostic log information.');
      expect(res.body.data.author.name).toBe(userA.name);
    });

    it('should allow admin to add a response comment', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/comments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ message: 'Thank you for reaching out. We are investigating.' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.author.role).toBe('ADMIN');
    });

    it('should reject unauthorized user from commenting on another user ticket (404)', async () => {
      const res = await request(app)
        .post(`/api/tickets/${ticket._id}/comments`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ message: 'Intruding comment attempt.' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/tickets/:id/comments', () => {
    beforeEach(async () => {
      await Comment.create({
        ticket: ticket._id,
        author: userA._id,
        message: 'Existing comment 1',
      });
      await Comment.create({
        ticket: ticket._id,
        author: admin._id,
        message: 'Existing response 2',
      });
    });

    it('should retrieve chronological comments for ticket owner', async () => {
      const res = await request(app)
        .get(`/api/tickets/${ticket._id}/comments`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(2);
      expect(res.body.data[0].message).toBe('Existing comment 1');
      expect(res.body.data[1].message).toBe('Existing response 2');
    });

    it('should prevent user B from retrieving comments on user A ticket', async () => {
      const res = await request(app)
        .get(`/api/tickets/${ticket._id}/comments`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/comments/:id', () => {
    let comment;

    beforeEach(async () => {
      comment = await Comment.create({
        ticket: ticket._id,
        author: userA._id,
        message: 'Comment to be deleted',
      });
    });

    it('should allow comment author to delete their own comment', async () => {
      const res = await request(app)
        .delete(`/api/comments/${comment._id}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should allow admin to delete comment', async () => {
      const res = await request(app)
        .delete(`/api/comments/${comment._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });

    it('should disallow other regular user from deleting comment (403)', async () => {
      const res = await request(app)
        .delete(`/api/comments/${comment._id}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(403);
    });
  });
});
