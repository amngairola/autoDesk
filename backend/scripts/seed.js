require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Ticket = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');
const ActivityLog = require('../src/models/ActivityLog');
const Notification = require('../src/models/Notification');

const connectDB = require('../src/config/database');

const seedDatabase = async () => {
  try {
    console.log('Connecting to database for seeding...');
    await connectDB();
    console.log('Connected! Purging existing collections for clean seed...');

    await Promise.all([
      User.deleteMany({}),
      Ticket.deleteMany({}),
      Comment.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    console.log('Cleared existing collections.');

    // 1. Create Admin User
    const adminName = process.env.ADMIN_NAME || 'Super Admin';
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPassword123!';

    const admin = await User.create({
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: 'ADMIN',
    });

    console.log(`Created Admin user: ${admin.email}`);

    // 2. Create 3 Regular Users
    const regularUsersData = [
      {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'UserPassword123!',
        role: 'USER',
      },
      {
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'UserPassword123!',
        role: 'USER',
      },
      {
        name: 'Charlie Davis',
        email: 'charlie@example.com',
        password: 'UserPassword123!',
        role: 'USER',
      },
    ];

    const users = await Promise.all(
      regularUsersData.map((userData) => User.create(userData))
    );
    console.log(`Created 3 regular users: ${users.map((u) => u.email).join(', ')}`);

    const [alice, bob, charlie] = users;

    // 3. Create at least 15 sample tickets
    const ticketsData = [
      // Alice tickets
      {
        title: 'Unable to process payment for Pro Plan subscription',
        description: 'Whenever I click the upgrade button, the checkout modal spins indefinitely without redirecting to Stripe.',
        category: 'BILLING',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        createdBy: alice._id,
        assignedTo: admin._id,
      },
      {
        title: 'Webhook delivery failures on endpoint /api/webhooks',
        description: 'We are receiving frequent 504 gateway timeout responses when webhook events are delivered to our server.',
        category: 'TECHNICAL',
        priority: 'URGENT',
        status: 'OPEN',
        createdBy: alice._id,
      },
      {
        title: 'Inquiry regarding SSO / SAML integration',
        description: 'Does the enterprise tier support Okta SAML 2.0 federation and SCIM directory provisioning?',
        category: 'GENERAL',
        priority: 'LOW',
        status: 'RESOLVED',
        createdBy: alice._id,
        assignedTo: admin._id,
      },
      {
        title: 'Invoice download returns blank PDF file',
        description: 'Attempting to download the invoice for invoice number INV-2024-009 results in an empty 0-byte PDF document.',
        category: 'BILLING',
        priority: 'MEDIUM',
        status: 'OPEN',
        createdBy: alice._id,
      },
      {
        title: 'Feature Request: Dark mode toggle in user dashboard',
        description: 'It would be great to have a native dark mode theme available for late-night ticket management sessions.',
        category: 'OTHER',
        priority: 'LOW',
        status: 'CLOSED',
        createdBy: alice._id,
      },

      // Bob tickets
      {
        title: 'Database connection pool exhaustion during peak traffic',
        description: 'Our backend cluster observed ECONNRESET errors from the database replica set during yesterday traffic surge.',
        category: 'TECHNICAL',
        priority: 'URGENT',
        status: 'OPEN',
        createdBy: bob._id,
      },
      {
        title: 'Clarification on monthly active user billing quotas',
        description: 'We want to understand how active users are counted towards our monthly billing tier allowance.',
        category: 'BILLING',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdBy: bob._id,
        assignedTo: admin._id,
      },
      {
        title: 'Rate limiter blocking legitimate automated health checks',
        description: 'The internal ping monitor receives 429 Too Many Requests when polling at 30-second intervals.',
        category: 'TECHNICAL',
        priority: 'HIGH',
        status: 'OPEN',
        createdBy: bob._id,
      },
      {
        title: 'Export data to CSV produces corrupted UTF-8 characters',
        description: 'When exporting tickets with non-ASCII characters or accents, accented glyphs render as replacement symbols.',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'RESOLVED',
        createdBy: bob._id,
        assignedTo: admin._id,
      },
      {
        title: 'Request to update billing organization VAT number',
        description: 'Please update our registered European VAT registration ID to EU382910492 on upcoming tax receipts.',
        category: 'BILLING',
        priority: 'LOW',
        status: 'CLOSED',
        createdBy: bob._id,
        assignedTo: admin._id,
      },

      // Charlie tickets
      {
        title: 'Authentication token expiring earlier than configured TTL',
        description: 'Session JWTs appear to expire after 2 hours even though our organization profile is configured for 24-hour retention.',
        category: 'TECHNICAL',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        createdBy: charlie._id,
        assignedTo: admin._id,
      },
      {
        title: 'Cannot invite team member with alias email domain',
        description: 'Inviting users with subdomains like @team.dev yields an invalid domain format error.',
        category: 'GENERAL',
        priority: 'MEDIUM',
        status: 'OPEN',
        createdBy: charlie._id,
      },
      {
        title: 'API documentation missing response schema for /notifications',
        description: 'The OpenAPI specification has an empty schema for the notification model read payload.',
        category: 'GENERAL',
        priority: 'LOW',
        status: 'RESOLVED',
        createdBy: charlie._id,
        assignedTo: admin._id,
      },
      {
        title: 'Security inquiry: Clarification on data retention policy',
        description: 'Our compliance department needs an official signed copy of the automated data purge guidelines.',
        category: 'OTHER',
        priority: 'LOW',
        status: 'OPEN',
        createdBy: charlie._id,
      },
      {
        title: 'Duplicate charge detected on corporate Amex card',
        description: 'Two identical charges of $149 were posted to our corporate credit card on November 15th.',
        category: 'BILLING',
        priority: 'URGENT',
        status: 'OPEN',
        createdBy: charlie._id,
      },
      {
        title: 'Mobile responsive layout issue on ticket details comment box',
        description: 'On iPhone Safari screens smaller than 390px width, the submit button is partially clipped.',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdBy: charlie._id,
        assignedTo: admin._id,
      },
    ];

    const createdTickets = await Ticket.insertMany(ticketsData);
    console.log(`Created ${createdTickets.length} sample tickets.`);

    // 4. Create sample comments
    const commentsData = [
      {
        ticket: createdTickets[0]._id,
        author: admin._id,
        message: 'Hello Alice, we have reviewed your gateway logs and identified a card validation error. Could you confirm if 3D Secure verification was prompted?',
      },
      {
        ticket: createdTickets[0]._id,
        author: alice._id,
        message: 'Hi Admin, yes the OTP prompt opened, but after submitting the code it got stuck on a blank white frame.',
      },
      {
        ticket: createdTickets[0]._id,
        author: admin._id,
        message: 'Thank you for the clarification. We are deploying a hotfix to the payment iframe integration.',
      },
      {
        ticket: createdTickets[2]._id,
        author: admin._id,
        message: 'Hi Alice, yes! Okta SAML 2.0 and SCIM directory sync are fully supported on Enterprise tiers. We have attached the setup guide.',
      },
      {
        ticket: createdTickets[6]._id,
        author: admin._id,
        message: 'Hello Bob, monthly active users are counted only when a user triggers at least one authenticated API or dashboard action during the calendar billing cycle.',
      },
      {
        ticket: createdTickets[6]._id,
        author: bob._id,
        message: 'Understood, that matches our expectations. Thanks for the quick response!',
      },
      {
        ticket: createdTickets[8]._id,
        author: admin._id,
        message: 'Resolved! We have added a BOM (Byte Order Mark) to the CSV exporter, ensuring Excel and LibreOffice render UTF-8 glyphs properly.',
      },
      {
        ticket: createdTickets[10]._id,
        author: admin._id,
        message: 'Charlie, we verified the refresh token rotation strategy. We found an edge case with multiple concurrent tab refreshes which we are patching.',
      },
    ];

    await Comment.insertMany(commentsData);
    console.log(`Created ${commentsData.length} sample comments.`);

    // 5. Create Activity Logs
    const activityLogs = [];
    createdTickets.forEach((t) => {
      activityLogs.push({
        ticket: t._id,
        actor: t.createdBy,
        action: 'TICKET_CREATED',
        details: {
          title: t.title,
          category: t.category,
          priority: t.priority,
          status: 'OPEN',
        },
      });

      if (t.status === 'IN_PROGRESS') {
        activityLogs.push({
          ticket: t._id,
          actor: admin._id,
          action: 'STATUS_CHANGED',
          details: { oldStatus: 'OPEN', newStatus: 'IN_PROGRESS' },
        });
      }

      if (t.status === 'RESOLVED') {
        activityLogs.push({
          ticket: t._id,
          actor: admin._id,
          action: 'STATUS_CHANGED',
          details: { oldStatus: 'IN_PROGRESS', newStatus: 'RESOLVED' },
        });
        activityLogs.push({
          ticket: t._id,
          actor: admin._id,
          action: 'TICKET_RESOLVED',
          details: { resolvedAt: new Date() },
        });
      }

      if (t.status === 'CLOSED') {
        activityLogs.push({
          ticket: t._id,
          actor: admin._id,
          action: 'STATUS_CHANGED',
          details: { oldStatus: 'RESOLVED', newStatus: 'CLOSED' },
        });
      }
    });

    await ActivityLog.insertMany(activityLogs);
    console.log(`Created ${activityLogs.length} activity log entries.`);

    // 6. Create sample notifications
    const sampleNotifications = [
      {
        recipient: alice._id,
        ticket: createdTickets[0]._id,
        message: 'Support team commented on your ticket "Unable to process payment for Pro Plan subscription".',
        type: 'NEW_COMMENT',
        isRead: false,
      },
      {
        recipient: alice._id,
        ticket: createdTickets[2]._id,
        message: 'Your ticket "Inquiry regarding SSO / SAML integration" has been marked as RESOLVED.',
        type: 'TICKET_RESOLVED',
        isRead: true,
      },
      {
        recipient: admin._id,
        ticket: createdTickets[1]._id,
        message: `New ticket created by Alice Johnson: "${createdTickets[1].title}"`,
        type: 'TICKET_CREATED',
        isRead: false,
      },
      {
        recipient: admin._id,
        ticket: createdTickets[5]._id,
        message: `New ticket created by Bob Smith: "${createdTickets[5].title}"`,
        type: 'TICKET_CREATED',
        isRead: false,
      },
    ];

    await Notification.insertMany(sampleNotifications);
    console.log(`Created ${sampleNotifications.length} sample notifications.`);

    console.log('\n=============================================');
    console.log('✅ DATABASE SEEDING COMPLETED SUCCESSFULLY!');
    console.log('=============================================');
    console.log('Admin Credentials:');
    console.log(`  Email:    ${adminEmail}`);
    console.log(`  Password: ${adminPassword}`);
    console.log('\nTest User Credentials:');
    console.log('  Email:    alice@example.com (or bob@example.com, charlie@example.com)');
    console.log('  Password: UserPassword123!');
    console.log('=============================================\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
};

seedDatabase();
