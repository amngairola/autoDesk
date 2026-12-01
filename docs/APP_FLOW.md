# Application Flow – AutoDesk Support Ticket Management System

This document explains the complete, real-world data flow of the AutoDesk application. It connects every step from the React UI down to the database and back, referencing the actual files in this repository.

---

## Complete End-to-End Request Pattern

Every major operation in AutoDesk follows this clean, predictable sequence:

```
[React Page]  ──>  [api/axios.js]  ──>  [Express Route]  ──>  [Middleware (Auth/Validation)]
      ▲                                                              │
      │                                                              ▼
[State / UI Update]  <──  [JSON Response]  <──  [Controller]  <──  [Service]  <──>  [Mongoose / MongoDB]
                                                      │       (same transaction)
                                                      └─►  [Outbox Event] ─► [Retrying Worker]
                                                                                ├─► ActivityLog
                                                                                └─► Notification ─► GET /api/notifications
```

---

## Flow A: Authentication Flow

```mermaid
flowchart TD
    User([User / Browser]) -->|Enter credentials| Form["Login.jsx or Register.jsx"]
    Form -->|Calls auth action| AuthCtx["context/AuthContext.jsx"]
    AuthCtx -->|POST /api/auth/register or /login| Axios["api/axios.js"]
    Axios -->|HTTP Request| Route["routes/auth.routes.js"]
    Route -->|Validate fields| Val["validators/auth.validator.js"]
    Val -->|Parsed req| Ctrl["controllers/auth.controller.js"]
    Ctrl -->|Delegates to| Svc["services/auth.service.js"]
    Svc -->|bcrypt.hash / compare| Model["models/User.js"]
    Model -->|MongoDB query| DB[("MongoDB Atlas")]
    Svc -->|Sign token (jwt)| Token["utils/generateToken.js"]
    Svc -->|User data + JWT| Ctrl
    Ctrl -->|HTTP 200/201 JSON| Axios
    Axios -->|Store token & user| AuthCtx
    AuthCtx -->|Update state| Router["App.jsx Routes"]
    Router -->|Navigate| Dest["/dashboard or /admin/dashboard"]
```

### Actual Project Files Involved
1. **Frontend View:** [Login.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/auth/Login.jsx) or [Register.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/auth/Register.jsx)
2. **State & Storage:** [AuthContext.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/context/AuthContext.jsx) stores the JWT in `localStorage` and exposes `user`, `login()`, `register()`, and `logout()`.
3. **HTTP Client:** [axios.js](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/api/axios.js) attaches `Authorization: Bearer <token>` to outgoing requests and intercepts `401 Unauthorized` errors.
4. **API Route:** [auth.routes.js](file:///c:/Users/AMAN/Desktop/ticketManagement/backend/src/routes/auth.routes.js) (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`).
5. **Validator:** [auth.validator.js](file:///c:/Users/AMAN/Desktop/ticketManagement/backend/src/validators/auth.validator.js) sanitizes emails and checks password length.
6. **Controller:** [auth.controller.js](file:///c:/Users/AMAN/Desktop/ticketManagement/backend/src/controllers/auth.controller.js) parses the request and formats the response.
7. **Service:** [auth.service.js](file:///c:/Users/AMAN/Desktop/ticketManagement/backend/src/services/auth.service.js) hashes passwords with `bcrypt` (10 rounds) and forces `role: 'USER'` on public sign-ups.
8. **Model:** [User.js](file:///c:/Users/AMAN/Desktop/ticketManagement/backend/src/models/User.js) defines schema with unique lowercase email and `password: { select: false }`.

---

## Flow B: Normal User Flow

```mermaid
flowchart LR
    A["Login (USER)"] --> B["User Dashboard"]
    B --> C["Create Ticket"]
    C --> D["View Own Tickets"]
    D --> E["Ticket Details"]
    E --> F["Add Comments"]
    E --> G["Edit / Delete (Only if OPEN)"]
    F --> H["Track Status & Receive Alerts"]
```

### Steps:
1. **Login:** User authenticates via `/login` and receives a JWT token with `role: "USER"`.
2. **Dashboard:** [Dashboard.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/user/Dashboard.jsx) loads personal tickets using `GET /api/tickets` with search, category, and status filters.
3. **Create Ticket:** User navigates to `/tickets/create`, fills in Title, Description, Category, Priority, and submits to `POST /api/tickets`.
4. **View Details:** Clicking a ticket opens [TicketDetail.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/user/TicketDetail.jsx) (`GET /api/tickets/:id`).
5. **Add Comments:** User writes messages in the comment box (`POST /api/tickets/:id/comments`).
6. **Edit / Delete Invariant:** The UI displays "Edit Ticket" and "Delete Ticket" buttons **only when the ticket status is `OPEN`**. If an admin moves the ticket to `IN_PROGRESS`, editing is disabled both in the UI and rejected with `400 Bad Request` by the backend.
7. **Notifications:** When support staff update status or comment, the user sees unread badges via [NotificationDropdown.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/components/common/NotificationDropdown.jsx).

---

## Flow C: Admin Flow

```mermaid
flowchart LR
    A["Login (ADMIN)"] --> B["Admin Dashboard (/admin/dashboard)"]
    B --> C["View Metrics & Distribution"]
    B --> D["Manage Queue (/admin/tickets)"]
    D --> E["Search & Filter System Tickets"]
    E --> F["Open Ticket Details"]
    F --> G["Change Status (IN_PROGRESS, RESOLVED, CLOSED)"]
    F --> H["Change Priority (LOW, MEDIUM, HIGH, URGENT)"]
    F --> I["Assign to Staff / Add Staff Comment"]
    G & H & I --> J["Customer Notified Asynchronously"]
```

### Steps:
1. **Admin Login:** Admin logs in and receives a token with `role: "ADMIN"`.
2. **Dashboard Stats:** [AdminDashboard.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/admin/AdminDashboard.jsx) calls `GET /api/admin/dashboard` to display counts (Total, Open, In Progress, Resolved, Closed) and priority distribution.
3. **Queue Triage:** [AdminTickets.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/admin/AdminTickets.jsx) calls `GET /api/admin/tickets` to filter all submitted tickets across all users.
4. **Lifecycle Control:** In [AdminTicketDetail.jsx](file:///c:/Users/AMAN/Desktop/ticketManagement/frontend/src/pages/admin/AdminTicketDetail.jsx), the admin updates status or priority via `PATCH /api/admin/tickets/:id`.
5. **Event Dispatch:** Updating the ticket automatically emits `ticket:statusUpdated`, which generates an `ActivityLog` record and creates an in-app `Notification` for the customer.

---

## Flow D: Detailed Ticket Creation Flow (Step-by-Step)

Here is exactly what occurs under the hood when a customer clicks **"Create Ticket"**:

```mermaid
sequenceDiagram
    autonumber
    actor Customer as User (Browser)
    participant Page as CreateTicket.jsx
    participant Axios as api/axios.js
    participant Route as routes/ticket.routes.js
    participant AuthMW as middleware/auth.middleware.js
    participant Val as validators/ticket.validator.js
    participant Ctrl as controllers/ticket.controller.js
    participant Svc as services/ticket.service.js
    participant Model as models/Ticket.js
    participant DB as MongoDB Atlas
    participant Bus as events/eventEmitter.js
    participant Listeners as events/ticket.listeners.js

    Customer->>Page: 1. Fills form & clicks "Submit Ticket"
    Page->>Axios: 2. api.post('/tickets', { title, description, category, priority })
    Axios->>Route: 3. POST /api/tickets (Authorization: Bearer <token>)
    Route->>AuthMW: 4. requireAuth verifies JWT signature & sets req.user
    AuthMW->>Val: 5. createTicketValidator checks length, types & enums
    Val->>Ctrl: 6. ticketController.createTicket(req, res)
    Ctrl->>Svc: 7. ticketService.createTicket(req.body, req.user)
    Svc->>Model: 8. Ticket.create({ ...data, createdBy: user._id, status: 'OPEN' })
    Model->>DB: 9. Persists document in MongoDB Atlas
    DB-->>Model: Saved Ticket Document
    
    rect rgb(240, 248, 255)
        Svc->>Bus: 10a. emit('ticket:created', { ticket, actor })
        Bus->>Listeners: 10b. handleTicketCreated writes ActivityLog & notifies admins
    end
    
    Svc-->>Ctrl: Returns populated ticket
    Ctrl-->>Axios: 11a. HTTP 201 Created { success: true, data: ticket }
    Axios-->>Page: 11b. TanStack Query cache invalidation
    Page-->>Customer: 11c. Success toast & redirect to /dashboard
```

---

## Flow E: Ticket Status Update Flow (Admin to User)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Support Admin
    participant Page as AdminTicketDetail.jsx
    participant Route as routes/admin.routes.js
    participant RoleMW as middleware/role.middleware.js
    participant Svc as services/admin.service.js
    participant Bus as events/eventEmitter.js
    participant Listeners as events/ticket.listeners.js
    participant DB as MongoDB Atlas
    actor User as Customer

    Admin->>Page: Selects new status (e.g., "RESOLVED") & clicks Update
    Page->>Route: PATCH /api/admin/tickets/:id { status: 'RESOLVED' }
    Route->>RoleMW: requireRole('ADMIN') confirms admin privileges
    RoleMW->>Svc: adminService.updateTicketStatus(ticketId, 'RESOLVED', adminUser)
    Svc->>DB: Ticket.findByIdAndUpdate(ticketId, { status: 'RESOLVED' })
    DB-->>Svc: Updated Ticket
    
    par Async Event Emission
        Svc->>Bus: emit('ticket:statusUpdated', payload)
        Bus->>Listeners: handleStatusUpdated(payload)
        Listeners->>DB: ActivityLog.create({ action: 'STATUS_CHANGED', details })
        Listeners->>DB: Notification.create({ recipient: ticket.createdBy, message })
    end
    
    Svc-->>Page: HTTP 200 OK { success: true, data: updatedTicket }
    Note over User,DB: Customer visits app or polls /api/notifications
    User->>DB: GET /api/notifications
    DB-->>User: Returns unread notification: 'Your ticket status was changed to RESOLVED'
```

---

## Flow F: Comments & Discussion Flow

```mermaid
sequenceDiagram
    autonumber
    actor Author as Customer or Admin
    participant DetailUI as TicketDetail.jsx
    participant Route as routes/ticket.routes.js
    participant Svc as services/comment.service.js
    participant Model as models/Comment.js
    participant Bus as events/eventEmitter.js
    participant Listeners as events/ticket.listeners.js
    participant DB as MongoDB Atlas

    Author->>DetailUI: Types comment text & clicks "Send"
    DetailUI->>Route: POST /api/tickets/:id/comments { message: "Update..." }
    Route->>Svc: commentService.addComment(ticketId, message, user)
    Svc->>DB: Verify ticket exists & is not CLOSED (IDOR check)
    Svc->>Model: Comment.create({ ticket: ticketId, author: user._id, message })
    Model->>DB: Persist comment
    
    par Async Side Effects
        Svc->>Bus: emit('ticket:commentAdded', payload)
        Bus->>Listeners: Create ActivityLog ('COMMENT_ADDED') & Notification for recipient
    end
    
    Svc-->>DetailUI: HTTP 201 Created with populated author info
    DetailUI-->>Author: Instantly appends comment to conversational timeline
```

---

## Flow G: Notification Flow

```mermaid
sequenceDiagram
    autonumber
    participant Event as Background Ticket Listener
    participant NotifModel as models/Notification.js
    participant DB as MongoDB Atlas
    actor Customer as User (Browser)
    participant Dropdown as NotificationDropdown.jsx
    participant Route as routes/notification.routes.js

    Event->>NotifModel: Notification.create({ recipient, ticket, message, type, isRead: false })
    NotifModel->>DB: Saved in notifications collection
    Customer->>Dropdown: Opens notification bell icon
    Dropdown->>Route: GET /api/notifications
    Route->>DB: Find notifications for user (sorted newest first)
    DB-->>Dropdown: { notifications: [...], unreadCount: 1 }
    Dropdown-->>Customer: Displays red counter badge and message list
    Customer->>Dropdown: Clicks notification or "Mark all as read"
    Dropdown->>Route: PATCH /api/notifications/:id/read or /read-all
    Route->>DB: Update isRead = true
    DB-->>Dropdown: Updated unreadCount = 0
```
