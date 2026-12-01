# Architecture Guide – AutoDesk Support Ticket Management System

## 1. System Overview & Architecture Diagram

AutoDesk is a full-stack Support Ticket Management System built with a **3-Tier Monolithic Client-Server Architecture** and an internal asynchronous **Event-Driven Subsystem**.

```mermaid
flowchart TD
    subgraph Frontend ["Presentation Tier (React 18 + Vite)"]
        UI["React SPA (Tailwind CSS)"]
        State["State Management (AuthContext + TanStack Query)"]
        Axios["Axios HTTP Client with JWT Interceptor"]
        UI --> State
        State --> Axios
    end

    subgraph Backend ["Application Tier (Node.js + Express)"]
        direction TB
        Security["Security Middlewares (Helmet, CORS, Rate Limit)"]
        Routes["Express Routers (/auth, /tickets, /admin, etc.)"]
        AuthMW["Auth & Role Middlewares (verifyToken, requireRole)"]
        Validators["Input Validation (express-validator)"]
        Controllers["Controllers (HTTP Request/Response handling)"]
        Services["Services (Domain Rules, Authorization & Logic)"]
        Outbox["MongoDB Transactional Outbox"]
        Worker["Retrying Outbox Worker"]
        Wakeup["EventEmitter (Worker Wake-Up Hint)"]

        Security --> Routes
        Routes --> AuthMW
        AuthMW --> Validators
        Validators --> Controllers
        Controllers --> Services
        Services -->|Same transaction| Outbox
        Services -.->|Wake early| Wakeup
        Wakeup --> Worker
        Outbox --> Worker
    end

    subgraph Database ["Data Tier (MongoDB Atlas)"]
        Mongoose["Mongoose ODM (Schemas & Indexes)"]
        MongoDB[("MongoDB Atlas Cloud")]
        Services --> Mongoose
        Listeners --> Mongoose
        Mongoose --> MongoDB
    end

    Axios -->|HTTPS / JSON REST API| Security
```

---

## 2. Responsibilities by Tier

### Presentation Tier (Frontend)
- **Framework:** React 18 with Vite and Tailwind CSS.
- **Routing & Guards:** React Router DOM v6 with `<ProtectedRoute>` (blocks unauthenticated users) and `<AdminRoute>` (blocks non-admin users).
- **Client State:** `AuthContext` provides authentication state, and TanStack Query manages API data caching and invalidation.
- **HTTP Client:** Axios instance in `src/api/axios.js` automatically injects the `Authorization: Bearer <token>` header and handles session expiration redirects.

### Application Tier (Backend)
- **Framework:** Node.js with Express.js.
- **Security Middlewares:** `helmet` for secure HTTP headers, `cors` for origin whitelisting, and `express-rate-limit` for DDoS and brute-force mitigation.
- **Controller-Service-Model Pattern:**
  - **Controllers:** Parse request bodies/query params and format standard JSON envelopes using `ApiResponse`.
  - **Services:** Pure business rules, database queries, and ticket ownership validation.
  - **Models:** Declarative Mongoose schemas with type casting, validation, and compound indexes.
- **Reliable events:** Services save the business change and outbox event in one MongoDB transaction. A worker polls, claims, retries, and processes events. Node's `EventEmitter` only wakes a local worker early; polling recovers work after restarts.
- **Idempotency:** Outbox event IDs are unique keys on audit logs; notification uniqueness is enforced per `(eventId, recipient)`, so retries do not duplicate side effects.

### Data Tier (Database)
- **Database:** MongoDB Atlas (NoSQL Document Store).
- **Collections:** `users`, `tickets`, `comments`, `notifications`, and `activitylogs`.

---

## 3. Backend Folder Structure

```
backend/src/
├── config/             # Database connection setup
│   └── database.js
├── controllers/        # Request & response handling
│   ├── admin.controller.js
│   ├── auth.controller.js
│   ├── comment.controller.js
│   ├── notification.controller.js
│   └── ticket.controller.js
├── events/             # Decoupled async event handling
│   ├── eventEmitter.js # Node.js EventEmitter singleton
│   ├── ticket.events.js# Event string constants
│   └── ticket.listeners.js # Handlers for notifications & logs
├── middleware/         # Reusable request filters
│   ├── auth.middleware.js     # JWT Bearer token verification
│   ├── role.middleware.js     # Role-based access control (ADMIN)
│   ├── validate.middleware.js # express-validator checker
│   ├── error.middleware.js    # Centralized exception handler
│   └── notFound.middleware.js # 404 handler for unknown routes
├── models/             # Mongoose schemas & indexes
│   ├── User.js
│   ├── Ticket.js
│   ├── Comment.js
│   ├── Notification.js
│   └── ActivityLog.js
├── routes/             # REST route declarations
│   ├── admin.routes.js
│   ├── auth.routes.js
│   ├── comment.routes.js
│   ├── notification.routes.js
│   └── ticket.routes.js
├── services/           # Core business logic & database queries
│   ├── admin.service.js
│   ├── auth.service.js
│   ├── comment.service.js
│   ├── notification.service.js
│   └── ticket.service.js
├── utils/              # Helper utilities
│   ├── ApiError.js     # Operational error class
│   ├── ApiResponse.js  # Standard JSON response envelope
│   ├── asyncHandler.js # Async wrapper catching rejected promises
│   └── generateToken.js# JWT generator
├── validators/         # express-validator schemas
│   ├── auth.validator.js
│   ├── comment.validator.js
│   └── ticket.validator.js
├── app.js              # Express app setup and middleware chain
└── server.js           # Server bootstrap and DB initialization
```

---

## 4. The Controller-Service-Model Pattern

AutoDesk strictly separates concerns into three distinct layers:

1. **Controller Layer (e.g., `ticket.controller.js`):**
   - Extracts inputs from `req.body`, `req.params`, and `req.query`.
   - Delegates work to the service layer.
   - Wraps successful output in `ApiResponse.send(res)`.
   - Wrapped with `asyncHandler` so any thrown errors automatically reach the centralized error handler.

2. **Service Layer (e.g., `ticket.service.js`):**
   - Contains 100% of the domain rules and authorization invariants.
   - Enforces ownership checks (e.g. regular users only see their own tickets).
   - Validates state rules (e.g. users can only edit or delete tickets when `status === 'OPEN'`).
   - Dispatches domain events (`TICKET_EVENTS.CREATED`) inside safe `try/catch` blocks.

3. **Model Layer (e.g., `Ticket.js`):**
   - Defines Mongoose schemas, types, required fields, and enum whitelists.
   - Defines compound indexes to accelerate high-frequency queries.

---

## 5. Security & Authentication Architecture

### Authentication
- **Password Hashing:** Passwords are never stored in plaintext. They are salted and hashed with `bcrypt` (10 rounds) in the `User` schema's pre-save hook.
- **JWT Signing:** Authenticated users receive an HMAC SHA-256 signed JWT containing their user ID and role, expiring in 24 hours.
- **Hash Sanitization:** The `password` field is configured with `select: false` on the User model and stripped during JSON transformations.

### Authorization & IDOR Defense
- **Role-Based Access Control (RBAC):** Admin routes are protected by `requireRole('ADMIN')`. If a regular user calls `/api/admin/*`, they receive `403 Forbidden`.
- **Privilege Escalation Prevention:** Public registration strictly forces `role: 'USER'`, ignoring any user-supplied role in `req.body`.
- **Insecure Direct Object Reference (IDOR) Defense:** Whenever a regular user queries or alters a ticket, the service layer queries `{ _id: ticketId, createdBy: user._id }`. If the ticket does not belong to the user, the API responds with `404 Not Found` rather than `403 Forbidden`, preventing attackers from guessing whether ticket IDs exist.

---

## 6. Transactional Outbox and Notification Handling

1. A service opens a MongoDB session and transaction.
2. It writes the ticket/comment mutation and an `OutboxEvent` document in that same transaction. Both commit, or neither does.
3. After commit, the service emits `outbox.wakeup` as a best-effort local hint. The worker also polls every second, so a missed wake-up or process restart does not lose committed events.
4. The worker claims a pending event with a short lease, processes audit and notification writes, and marks the event processed in a transaction.
5. Failures are retried with exponential backoff. After eight attempts, the event is marked `FAILED` for inspection.
6. Unique `eventId` keys on activity logs and `(eventId, recipient)` on notifications make a repeated delivery safe.

MongoDB transactions require a replica set. MongoDB Atlas supports this; a local MongoDB deployment must be configured as a replica set. The browser notification dropdown uses TanStack Query to fetch `/api/notifications` every 15 seconds. That is near-real-time polling, not WebSockets or server-sent events.
