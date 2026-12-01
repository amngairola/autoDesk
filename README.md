# AutoDesk - Full-Stack Support Ticket Management System

AutoDesk is a production-quality, full-stack **Support Ticket Management System (Mini Helpdesk)** built with Node.js, Express, MongoDB (Mongoose), React.js, and Tailwind CSS.

The application allows regular customers to submit and track support tickets, converse with support agents, and monitor ticket lifecycles, while administrators manage the global ticket queue, update statuses and priorities, assign tickets to representatives, and monitor analytics.

---

## Table of Contents

0. [Architecture & Technical Documentation](#architecture--technical-documentation)
1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Technology Stack](#3-technology-stack)
4. [Architecture Explanation](#4-architecture-explanation)
5. [Project Folder Structure](#5-project-folder-structure)
6. [Database Schema & Entity Relationships](#6-database-schema--entity-relationships)
7. [Authentication & Authorization Flow](#7-authentication--authorization-flow)
8. [Event-Driven Architecture](#8-event-driven-architecture)
9. [REST API Documentation](#9-rest-api-documentation)
10. [Environment Variables](#10-environment-variables)
11. [Local Installation Guide](#11-local-installation-guide)
12. [Running the Application](#12-running-the-application)
13. [Database Seeding](#13-database-seeding)
14. [Test Execution](#14-test-execution)
15. [Deployment Guide (Render & Vercel)](#15-deployment-guide-render--vercel)
16. [Design Decisions & Trade-Offs](#16-design-decisions--trade-offs)
17. [Known Limitations](#17-known-limitations)

---

## Architecture & Technical Documentation

Comprehensive, clear, and beginner-friendly technical documentation is available in the [`docs/`](file:///c:/Users/AMAN/Desktop/ticketManagement/docs) directory:

- 📐 **[System Architecture](file:///c:/Users/AMAN/Desktop/ticketManagement/docs/ARCHITECTURE.md):** 3-tier monolithic model, Controller-Service-Model pattern, backend folder structure, database interaction, authentication, RBAC, IDOR defense, and asynchronous event handling.
- 🔄 **[Application Flow (APP_FLOW.md)](file:///c:/Users/AMAN/Desktop/ticketManagement/docs/APP_FLOW.md):** The complete end-to-end guide detailing actual project files, routes, controllers, services, and models across Authentication, Normal User, Admin, Ticket Creation (11-step walkthrough), Ticket Updates, Comments, and Notifications.
- 🗄️ **[Database Design](file:///c:/Users/AMAN/Desktop/ticketManagement/docs/DATABASE_DESIGN.md):** MongoDB entity relationship diagram (ERD), full schema definitions with field constraints, compound indexing strategy, and data integrity cascading rules.
- 📖 **[REST API Documentation](file:///c:/Users/AMAN/Desktop/ticketManagement/docs/API_DOCUMENTATION.md):** Complete REST endpoint directory, HTTP methods, headers, request bodies, query parameters, success payloads, and HTTP error responses.

---

## 1. Project Overview

AutoDesk is designed to solve real-world helpdesk challenges:
- **Separation of Concerns:** Business logic lives strictly in services; controllers handle HTTP request/response formatting; middleware handles cross-cutting concerns (auth, RBAC, input validation, error handling).
- **IDOR Protection:** Ownership is strictly validated in database queries; queries for unauthorized or non-existent tickets return `404 Not Found` to prevent resource enumeration attacks.
- **Reliable Event Processing:** Ticket changes and outbox events are committed in one MongoDB transaction. A retrying worker writes audit logs and notifications idempotently; an in-process EventEmitter only wakes the worker early.
- **High-Performance UI:** Built with Vite, React 18, Tailwind CSS, and TanStack Query, offering instant feedback, clean typography, responsive data tables, and an intuitive user interface.

---

## 2. Key Features

### For Regular Users
- **Authentication:** JWT-based signup and login with hashed passwords (`bcrypt`). Automatic assignment to `USER` role.
- **Ticket Submission:** Create tickets with Title, Description, Category (`TECHNICAL`, `BILLING`, `GENERAL`, `OTHER`), and Priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`).
- **Ticket Management:** View personal tickets with status/priority filtering, category filtering, search, and pagination.
- **Eligibility-Restricted Edits:** Edit ticket details or delete tickets **only** while their status is `OPEN`.
- **Discussion Thread:** Communicate back-and-forth with support staff through comments.
- **Audit Timeline:** View full activity logs of ticket status and priority transitions.
- **In-App Notifications:** Real-time badge counter and dropdown notifications for updates on tickets.

### For Administrators
- **Administrative Queue:** Unified view of all tickets submitted across all users.
- **Filtering & Search:** Real-time search by title or description, filtering by status, priority, and category, and multi-field sorting.
- **Lifecycle Management:** Update ticket status (`OPEN` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`) and priority tier.
- **Staff Assignment:** Assign tickets to specific administrator accounts.
- **Executive Analytics Dashboard:**
  - Total, Open, In Progress, Resolved, and Closed metrics.
  - Priority distribution breakdown.
  - Real-time audit activity feed driven by the event bus.

---

## 3. Technology Stack

### Backend
- **Runtime:** Node.js (CommonJS)
- **Framework:** Express.js
- **Database ODM:** Mongoose (MongoDB)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`), `bcrypt` (10 salt rounds)
- **Validation:** `express-validator` (exclusively used for request sanitation and schema validation)
- **Security:** `helmet` (HTTP security headers), `cors` (origin whitelisting), `express-rate-limit` (brute-force and DDoS protection)
- **Testing:** Jest, Supertest, `mongodb-memory-server`

### Frontend
- **Framework:** React.js (v18)
- **Build Tool:** Vite
- **Styling:** Tailwind CSS (custom color scales, accessible contrast)
- **State Management:** React Context API (`AuthContext`) and TanStack Query
- **Routing:** React Router DOM (v6) with Protected and Role-Based Route Guards
- **Icons:** `lucide-react`
- **HTTP Client:** Axios with centralized interceptors

---

## 4. Architecture Explanation

The project uses a monorepo structure separating the client and server applications:

```
┌─────────────────────────────────────────────────────────────┐
│                       Client (Vite React)                   │
│   Axios Interceptor ──> JWT Storage ──> Role-Based Routes   │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    Express API Gateway                      │
│   Helmet ──> CORS ──> Rate Limiter ──> express.json()       │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌───────────────────────┐             ┌───────────────────────┐
│   Auth & RBAC Guards  │             │ Input Validator Chain │
│ requireAuth / requireRole           │   express-validator   │
└───────────┬───────────┘             └───────────┬───────────┘
            │                                     │
            └──────────────────┬──────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                   Thin Express Controllers                  │
│       auth, ticket, comment, admin, notification            │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                       Service Layer                         │
│           (Encapsulated Business Logic & Transactions)      │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
               │ Emits Decoupled Events       │ Queries / Writes
               ▼                              ▼
┌─────────────────────────────┐  ┌────────────────────────────┐
│      AppEventEmitter        │  │     Mongoose Models        │
│   ticket.created / updated  │  │ User, Ticket, Comment,     │
│   ticket.statusChanged ...  │  │ ActivityLog, Notification  │
└──────────────┬──────────────┘  └────────────────────────────┘
               ▼
┌─────────────────────────────┐
│       Event Listeners       │
│  - Creates ActivityLog      │
│  - Creates Notifications    │
└─────────────────────────────┘
```

---

## 5. Project Folder Structure

```
support-ticket-system/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js              # MongoDB Mongoose connection
│   │   ├── models/
│   │   │   ├── User.js                  # User schema & password hashing
│   │   │   ├── Ticket.js                # Ticket schema, indexes & validation
│   │   │   ├── Comment.js               # Comment schema
│   │   │   ├── ActivityLog.js           # Immutable audit log
│   │   │   └── Notification.js          # In-app notifications
│   │   ├── routes/
│   │   │   ├── auth.routes.js           # /api/auth routes
│   │   │   ├── ticket.routes.js         # /api/tickets routes
│   │   │   ├── comment.routes.js        # /api/comments routes
│   │   │   ├── admin.routes.js          # /api/admin routes
│   │   │   └── notification.routes.js   # /api/notifications routes
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── ticket.controller.js
│   │   │   ├── comment.controller.js
│   │   │   ├── admin.controller.js
│   │   │   └── notification.controller.js
│   │   ├── services/
│   │   │   ├── auth.service.js          # Auth business logic
│   │   │   ├── ticket.service.js        # Ticket CRUD & IDOR validation
│   │   │   ├── comment.service.js       # Comment operations
│   │   │   ├── admin.service.js         # Admin queue & metrics
│   │   │   └── notification.service.js  # Notification management
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js       # JWT extraction & hydration
│   │   │   ├── role.middleware.js       # RBAC check (requireRole)
│   │   │   ├── validate.middleware.js   # express-validator runner
│   │   │   ├── notFound.middleware.js   # 404 handler
│   │   │   └── error.middleware.js      # Centralized error handler
│   │   ├── validators/
│   │   │   ├── auth.validator.js
│   │   │   ├── ticket.validator.js
│   │   │   └── comment.validator.js
│   │   ├── events/
│   │   │   ├── eventEmitter.js          # Node EventEmitter singleton
│   │   │   ├── ticket.events.js         # Constant event symbols
│   │   │   └── ticket.listeners.js      # Decoupled audit & notification listeners
│   │   ├── utils/
│   │   │   ├── ApiError.js              # Structured error class
│   │   │   ├── ApiResponse.js           # Uniform response formatter
│   │   │   ├── asyncHandler.js          # Async wrapper
│   │   │   └── generateToken.js         # JWT signing utility
│   │   ├── app.js                       # Express app configuration
│   │   └── server.js                    # Server entry point
│   ├── scripts/
│   │   └── seed.js                      # Database seed script
│   ├── tests/
│   │   ├── setup.js                     # MongoMemoryServer test harness
│   │   ├── auth.test.js                 # Authentication integration tests
│   │   ├── authorization.test.js        # RBAC & IDOR protection tests
│   │   ├── ticket.test.js               # Ticket CRUD tests
│   │   ├── comment.test.js              # Comments tests
│   │   └── event.test.js                # Event-driven listener tests
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.js                 # Centralized Axios with interceptors
│   │   ├── components/
│   │   │   ├── common/
│   │   │   │   ├── Badge.jsx            # Status, Priority, Category badges
│   │   │   │   ├── LoadingSpinner.jsx   # Spinner component
│   │   │   │   └── NotificationDropdown.jsx # In-app notification popover
│   │   │   └── layout/
│   │   │       └── Navbar.jsx           # Responsive navigation header
│   │   ├── context/
│   │   │   └── AuthContext.jsx          # User authentication state
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── Login.jsx            # Sign-in page with demo buttons
│   │   │   │   └── Register.jsx         # Registration page
│   │   │   ├── user/
│   │   │   │   ├── Dashboard.jsx        # Customer dashboard & ticket list
│   │   │   │   ├── CreateTicket.jsx     # Submit ticket form
│   │   │   │   └── TicketDetail.jsx     # Detail view, comments & activity
│   │   │   └── admin/
│   │   │       ├── AdminDashboard.jsx   # Metrics, charts & live activity
│   │   │       ├── AdminTickets.jsx     # Global ticket queue
│   │   │       └── AdminTicketDetail.jsx # Admin management & assignment
│   │   ├── routes/
│   │   │   ├── ProtectedRoute.jsx       # Auth route guard
│   │   │   └── AdminRoute.jsx           # Admin-only route guard
│   │   ├── App.jsx                      # App route tree
│   │   ├── main.jsx                     # Vite mount
│   │   └── index.css                    # Tailwind CSS imports
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── vercel.json                      # Vercel SPA routing
│   └── .env.example
│
├── postman_collection.json              # Ready-to-import Postman collection
├── README.md
└── .gitignore
```

---

## 6. Database Schema & Entity Relationships

```
┌───────────────────────────┐
│           User            │
├───────────────────────────┤
│ _id: ObjectId             │
│ name: String              │
│ email: String (unique)    │
│ password: String (hashed) │
│ role: Enum [USER, ADMIN]  │
│ createdAt: Date           │
└─────────────┬─────────────┘
              │ 1
              │
              │ owns
              ▼ *
┌───────────────────────────┐       * ┌───────────────────────────┐
│          Ticket           │─────────│          Comment          │
├───────────────────────────┤ 1       ├───────────────────────────┤
│ _id: ObjectId             │         │ _id: ObjectId             │
│ title: String             │         │ ticket: ObjectId (Ref)    │
│ description: String       │         │ author: ObjectId (Ref)    │
│ category: Enum            │         │ message: String           │
│ priority: Enum            │         │ createdAt: Date           │
│ status: Enum              │         └───────────────────────────┘
│ createdBy: ObjectId (Ref) │
│ assignedTo: ObjectId (Ref)│       * ┌───────────────────────────┐
│ createdAt: Date           │─────────│        ActivityLog        │
└─────────────┬─────────────┘ 1       ├───────────────────────────┤
              │                       │ _id: ObjectId             │
              │                       │ ticket: ObjectId (Ref)    │
              │                       │ actor: ObjectId (Ref)     │
              │                       │ action: Enum              │
              │                       │ details: Object           │
              │                       │ createdAt: Date           │
              │                       └───────────────────────────┘
              │
              │                     * ┌───────────────────────────┐
              └───────────────────────│       Notification        │
                                      ├───────────────────────────┤
                                      │ _id: ObjectId             │
                                      │ recipient: ObjectId (Ref) │
                                      │ ticket: ObjectId (Ref)    │
                                      │ message: String           │
                                      │ type: String              │
                                      │ isRead: Boolean           │
                                      │ createdAt: Date           │
                                      └───────────────────────────┘
```

### Strategic MongoDB Indexes:
- **`Ticket` Model:**
  - `{ createdBy: 1, createdAt: -1 }`: Optimizes user ticket dashboard queries.
  - `{ status: 1, priority: 1 }`: Optimizes administrative status/priority filtering.
  - `{ createdAt: -1 }`: Optimizes global chronologically-ordered queues.
  - `{ title: 'text', description: 'text' }`: Accelerates keyword searches.
- **`Notification` Model:**
  - `{ recipient: 1, isRead: 1, createdAt: -1 }`: Rapid unread notification count and retrieval.
- **`ActivityLog` Model:**
  - `{ ticket: 1, createdAt: -1 }`: Fast timeline retrieval per ticket.

---

## 7. Authentication & Authorization Flow

### Registration Flow
1. Client submits `POST /api/auth/register` with `name`, `email`, `password`.
2. `express-validator` verifies email format, password length (minimum 6 chars), and name length.
3. System checks for duplicate email. If found, returns `409 Conflict`.
4. Password hashed using `bcrypt` (10 rounds).
5. User is created with **`role: 'USER'` strictly enforced**. Public registration cannot grant `ADMIN` role.
6. Signed JWT returned with payload `{ id: user._id, role: user.role }`.

### Login Flow
1. Client submits `POST /api/auth/login` with `email` and `password`.
2. User queried with password field explicitly selected (`+password`).
3. `user.comparePassword(password)` validates credentials using `bcrypt.compare`.
4. JWT token issued with configured expiry (`7d`).

### Authorization Rules
| Resource | Action | USER Role | ADMIN Role |
| :--- | :--- | :---: | :---: |
| `/api/tickets` | Create ticket | ✅ | ✅ |
| `/api/tickets` | View tickets | ✅ (Own tickets only) | ✅ (All tickets) |
| `/api/tickets/:id` | View ticket details | ✅ (Own ticket only; 404 otherwise) | ✅ (Any ticket) |
| `/api/tickets/:id` | Edit ticket | ✅ (Own ticket & status is `OPEN`) | ❌ (Use admin endpoints) |
| `/api/tickets/:id` | Delete ticket | ✅ (Own ticket & status is `OPEN`) | ❌ |
| `/api/tickets/:id/comments` | Post comment | ✅ (Own tickets only) | ✅ (Any ticket) |
| `/api/admin/*` | Access admin routes | ❌ (403 Forbidden) | ✅ |
| `/api/admin/tickets/:id` | Update status/priority | ❌ | ✅ |
| `/api/admin/tickets/:id/assign` | Assign admin | ❌ | ✅ |

---

## 8. Event-Driven Architecture

Secondary actions (audit logging and notifications) are processed from a MongoDB outbox. Ticket services store the ticket change and event in the same transaction. A background worker polls pending events, retries failures with exponential backoff, and uses the EventEmitter only as a local wake-up hint.

### Event Lifecycle:
```
[User / Admin HTTP Request]
            │
            ▼
   [Ticket Service] ── MongoDB transaction ──► [Ticket Change + Outbox Event]
            │                                             │
            ▼                                             ▼
      [HTTP Response]                            [Retrying Outbox Worker]
                                                        │
                                      ┌─────────────────┴─────────────────┐
                                      ▼                                   ▼
                               [ActivityLog]                        [Notification]
                              eventId unique                     eventId + recipient unique
```

### Supported Events:
1. `ticket.created`: Generates creation audit log; alerts all admins.
2. `ticket.updated`: Logs changes made to ticket title, description, or category.
3. `ticket.statusChanged`: Records old and new status; notifies ticket owner (avoiding duplicate notifications when resolved).
4. `ticket.priorityChanged`: Records priority change; notifies ticket owner.
5. `ticket.commentAdded`: Records comment creation; notifies recipient (user or assigned admin).
6. `ticket.resolved`: Records resolution timestamp; sends dedicated resolution notification.
7. `ticket.deleted`: Logs deletion record.

### State Transition Validation Machine:
The API enforces valid administrative ticket status transitions:
- `OPEN` ➔ `IN_PROGRESS`, `RESOLVED`, `CLOSED`
- `IN_PROGRESS` ➔ `OPEN`, `RESOLVED`, `CLOSED`
- `RESOLVED` ➔ `IN_PROGRESS`, `CLOSED`
- `CLOSED` ➔ `IN_PROGRESS` (reopening a closed ticket requires moving it to in-progress)

### Outbox Operation and Deployment Requirement:
- MongoDB transactions require a replica set. MongoDB Atlas supports this; local MongoDB must be configured as a replica set.
- Outbox events are processed at least once. Failures retry with exponential backoff up to eight attempts, then become `FAILED` for inspection.
- The browser still polls `/api/notifications` every 15 seconds. The durable outbox prevents losing event work; it does not provide push delivery. WebSockets or server-sent events could reduce notification display latency later.
- A broker such as Redis Streams or RabbitMQ could be added for high-volume distributed workloads; it is not required for the current MongoDB-backed worker.

---

## 9. REST API Documentation

All API responses follow a uniform JSON structure.

### Success Format:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {},
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "totalPages": 5
  }
}
```

### Error Format:
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "title",
      "message": "Title must be between 3 and 150 characters"
    }
  ]
}
```

### Endpoints Overview

#### 1. Authentication (`/api/auth`)
- `POST /api/auth/register` - Create a regular user account.
- `POST /api/auth/login` - Authenticate and retrieve JWT token.
- `GET /api/auth/me` - Retrieve authenticated user profile (`Bearer <token>`).

#### 2. User Tickets (`/api/tickets`)
- `POST /api/tickets` - Create a new support ticket.
- `GET /api/tickets?page=1&limit=10&status=OPEN&priority=HIGH&search=...` - List own tickets with pagination.
- `GET /api/tickets/:id` - Get ticket details (returns 404 if not owned).
- `PATCH /api/tickets/:id` - Edit title/description/category (allowed only while status is `OPEN`).
- `DELETE /api/tickets/:id` - Delete ticket (allowed only while status is `OPEN`).
- `GET /api/tickets/:id/activity` - Retrieve audit history for the ticket.

#### 3. Comments (`/api/tickets/:id/comments` & `/api/comments`)
- `POST /api/tickets/:id/comments` - Post comment on a ticket.
- `GET /api/tickets/:id/comments` - Retrieve comment thread.
- `DELETE /api/comments/:id` - Delete comment (author or admin only).

#### 4. Admin Management (`/api/admin`) - *Requires ADMIN Role*
- `GET /api/admin/dashboard` - Get system metrics, priority distribution, and recent activity.
- `GET /api/admin/tickets?page=1&limit=10&status=...&priority=...` - List all tickets in the system.
- `GET /api/admin/tickets/:id` - Get full details of any ticket.
- `PATCH /api/admin/tickets/:id` - Update status (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`) and priority.
- `PATCH /api/admin/tickets/:id/assign` - Assign ticket to an admin (`assignedTo: <adminId>`).
- `GET /api/admin/admins` - List all administrators for assignment dropdowns.

#### 5. Notifications (`/api/notifications`)
- `GET /api/notifications` - Retrieve recent notifications and unread count.
- `PATCH /api/notifications/:id/read` - Mark single notification as read.
- `PATCH /api/notifications/read-all` - Mark all unread notifications as read.

---

## 10. Environment Variables

### Backend Configuration (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/support_ticket_db
JWT_SECRET=super_secret_jwt_key_at_least_32_characters_long
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
ADMIN_NAME=Super Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=AdminPassword123!
```

### Frontend Configuration (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 11. Local Installation Guide

### Prerequisites
- Node.js >= 18.x (Node 20+ recommended)
- MongoDB instance (local or MongoDB Atlas connection string)
- Git

### 1. Clone the repository
```bash
git clone <repository_url>
cd ticketManagement
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

---

## 12. Running the Application

### Start the Backend Server
From the `backend` directory:
```bash
npm run dev
# Server starts on http://localhost:5000
```

### Start the Frontend Client
From the `frontend` directory in a separate terminal:
```bash
npm run dev
# Vite client starts on http://localhost:5173
```

---

## 13. Database Seeding

The seed script initializes the database with:
- 1 Administrator account (configured via environment variables)
- 3 Regular user accounts
- 16 Realistic sample tickets distributed across all categories, priorities, and statuses
- Sample comment conversations
- Full activity logs
- Unread and read notifications

To run the seed script:
```bash
cd backend
npm run seed
```

### Seed Accounts for Testing:
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@example.com` | `AdminPassword123!` |
| **User (Alice)** | `alice@example.com` | `UserPassword123!` |
| **User (Bob)** | `bob@example.com` | `UserPassword123!` |
| **User (Charlie)** | `charlie@example.com` | `UserPassword123!` |

*(Note: The login page includes 1-click Quick Demo Fill buttons for quick testing).*

---

## 14. Test Execution

The backend contains a comprehensive unit and integration test suite built with **Jest**, **Supertest**, and an isolated **in-memory MongoDB database** (`mongodb-memory-server`), ensuring zero test pollution against live databases.

To run the test suite:
```bash
cd backend
npm test
```

### Test Coverage Areas:
- **Authentication:** Registration, duplicate email prevention, login, invalid credentials, token verification, malformed token rejection.
- **Authorization & RBAC:** User blocked from admin endpoints (403), IDOR prevention on ticket access (404), IDOR prevention on updates, admin global access.
- **Ticket Management:** Ticket creation with default values, validation failures on invalid input, editing while OPEN, deletion eligibility, status transitions, pagination, and multi-parameter filtering.
- **Comments:** User commenting, staff responses, cross-user authorization barriers, deletion permissions.
- **Event-Driven Architecture:** Automatic ActivityLog generation, admin notification creation, statusChanged triggers, and resolution logs.

---

## 15. Deployment Guide (Render & Vercel)

### Backend Deployment (Render)
1. Push repository to GitHub.
2. In Render dashboard, click **New +** → **Web Service**.
3. Select your repository.
4. Set root directory to `backend`.
5. Set Build Command: `npm install`
6. Set Start Command: `npm start`
7. Add Environment Variables:
   - `NODE_ENV`: `production`
   - `PORT`: `10000`
   - `MONGODB_URI`: `<Your MongoDB Atlas connection URI>`
   - `JWT_SECRET`: `<Strong 32+ character secret>`
   - `JWT_EXPIRES_IN`: `7d`
   - `CLIENT_URL`: `<Your Vercel Frontend URL>`
   - `ADMIN_NAME`: `Super Admin`
   - `ADMIN_EMAIL`: `admin@example.com`
   - `ADMIN_PASSWORD`: `<Secure Admin Password>`
8. Click **Deploy Web Service**.

### Frontend Deployment (Vercel)
1. In Vercel dashboard, click **Add New...** → **Project**.
2. Select your repository.
3. Configure the Project:
   - Framework Preset: **Vite**
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add Environment Variable:
   - `VITE_API_URL`: `https://<your-render-backend-url>/api`
5. Click **Deploy**.
6. The `frontend/vercel.json` file automatically handles single-page routing rewrites to `/index.html`.

---

## 16. Design Decisions & Trade-Offs

1. **Returning 404 Instead of 403 on Inaccessible Tickets:**
   - *Decision:* When a regular user queries or attempts to modify a ticket that does not belong to them, the API responds with `404 Not Found` rather than `403 Forbidden`.
   - *Rationale:* Prevents attacker reconnaissance and ticket enumeration (IDOR attacks). An attacker cannot determine whether a ticket ID exists in the database.

2. **Transactional Outbox for Side Effects:**
   - *Decision:* Ticket/comment changes and their outbox events are written in one MongoDB transaction. A background worker performs audit and notification writes with retries.
   - *Rationale:* A committed business update cannot be left without its durable event. The in-memory EventEmitter is only a latency optimization; polling recovers events after process restarts.

3. **Restricting Ticket Edits & Deletions to `OPEN` Status:**
   - *Decision:* Regular users can modify ticket parameters or delete a ticket only while it remains in `OPEN` state.
   - *Rationale:* Prevents customer tampering once support representatives have begun active diagnosis (`IN_PROGRESS`) or reached resolution (`RESOLVED`).

4. **Dedicated Rate Limiter for Authentication:**
   - *Decision:* Implemented a strict rate limit of 30 requests per 15 minutes on `/api/auth/login` and `/api/auth/register`, separate from the global API limiter (300 req/15 min).
   - *Rationale:* Mitigates automated credential stuffing and brute-force password discovery.

5. **Ticket Deletion Cascading & Audit Preservation:**
   - *Decision:* Deleting an eligible `OPEN` ticket cascades to associated `Comment` and `Notification` collections to prevent dangling pointers, while preserving `ActivityLog` records.
   - *Rationale:* Guarantees database referential integrity without leaving orphaned notifications or comments, while maintaining historical audit logs for compliance.

6. **Idempotent Event Consumption:**
   - *Decision:* Each outbox event has a stable MongoDB ID; activity logs have a unique event ID and notifications have a unique `(eventId, recipient)` key.
   - *Rationale:* The worker may retry or reclaim an event after a crash, but those unique keys prevent duplicate side effects.

---

## 17. Known Limitations

1. **Worker Scaling:**
   - Multiple instances can safely poll the shared outbox using expiring processing leases, but high-volume workloads would benefit from a dedicated worker deployment and operational metrics for events in retry or terminal failure.
2. **Polling vs. WebSockets for Notifications:**
   - In-app notifications use polling intervals (15 seconds) rather than WebSockets (Socket.IO). This simplifies server statefulness and deployment to serverless or containerized tiers without requiring a sticky-session load balancer.
3. **Local Storage Bearer Token Trade-Off:**
   - JWT tokens are stored in browser `localStorage` for clean SPA token transmission. While protected with strict CORS and input sanitation, storing tokens in `localStorage` is susceptible to XSS if third-party untrusted scripts are injected. A production alternative is HTTP-only `SameSite=Strict` cookies.
