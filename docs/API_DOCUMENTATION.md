# REST API Documentation – AutoDesk Support Ticket Management System

## 1. Global API Standards

- **Base URL:** `http://localhost:5000/api` (Local) or `https://<deployed-domain>/api` (Production)
- **Content Type:** `application/json` for all POST, PATCH, and PUT requests.
- **Authentication Scheme:** `Authorization: Bearer <JWT_TOKEN>`

### Standard Success Response Envelope
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { ... }
}
```

### Standard Error Response Envelope
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "title",
      "message": "Title must be at least 3 characters"
    }
  ]
}
```

---

## 2. API Endpoint Directory

| Category | Method | Endpoint | Auth Required | Description |
| :--- | :---: | :--- | :---: | :--- |
| **System** | `GET` | `/api/health` | No | System health check and uptime. |
| **Auth** | `POST` | `/api/auth/register` | No | Register a new user (`USER` role). |
| **Auth** | `POST` | `/api/auth/login` | No | Authenticate user & return JWT token. |
| **Auth** | `GET` | `/api/auth/me` | Yes (`USER`, `ADMIN`) | Retrieve authenticated user profile. |
| **Tickets** | `POST` | `/api/tickets` | Yes (`USER`, `ADMIN`) | Create a new support ticket. |
| **Tickets** | `GET` | `/api/tickets` | Yes (`USER`, `ADMIN`) | List tickets with pagination & filters. |
| **Tickets** | `GET` | `/api/tickets/:id` | Yes (`USER`, `ADMIN`) | Fetch ticket details by ID. |
| **Tickets** | `PATCH` | `/api/tickets/:id` | Yes (`USER`, `ADMIN`) | Update ticket details (Only when OPEN). |
| **Tickets** | `DELETE`| `/api/tickets/:id` | Yes (`USER`, `ADMIN`) | Delete ticket (Only when OPEN). |
| **Comments**| `POST` | `/api/tickets/:id/comments` | Yes (`USER`, `ADMIN`) | Add a comment to a ticket. |
| **Comments**| `GET` | `/api/tickets/:id/comments` | Yes (`USER`, `ADMIN`) | List comments for a ticket. |
| **Comments**| `DELETE`| `/api/comments/:id` | Yes (`USER`, `ADMIN`) | Delete comment (Author or Admin). |
| **Activity**| `GET` | `/api/tickets/:id/activity` | Yes (`USER`, `ADMIN`) | Retrieve audit logs for a ticket. |
| **Admin** | `GET` | `/api/admin/dashboard` | Yes (`ADMIN`) | System-wide statistics and metrics. |
| **Admin** | `GET` | `/api/admin/admins` | Yes (`ADMIN`) | List active administrators. |
| **Admin** | `GET` | `/api/admin/tickets` | Yes (`ADMIN`) | Global ticket search and management list. |
| **Admin** | `GET` | `/api/admin/tickets/:id` | Yes (`ADMIN`) | Admin view of a specific ticket. |
| **Admin** | `PATCH` | `/api/admin/tickets/:id` | Yes (`ADMIN`) | Update ticket status and/or priority. |
| **Admin** | `PATCH` | `/api/admin/tickets/:id/assign`| Yes (`ADMIN`) | Assign ticket to an administrator. |
| **Notifications** | `GET` | `/api/notifications` | Yes (`USER`, `ADMIN`) | List user notifications. |
| **Notifications** | `PATCH` | `/api/notifications/:id/read` | Yes (`USER`, `ADMIN`) | Mark a single notification as read. |
| **Notifications** | `PATCH` | `/api/notifications/read-all` | Yes (`USER`, `ADMIN`) | Mark all user notifications as read. |

---

## 3. Endpoint Specifications

### 3.1 Health Check
- **Endpoint:** `GET /api/health`
- **Auth:** None
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Support Ticket System API is healthy",
  "timestamp": "2026-11-26T06:20:24.519Z",
  "uptime": 128.4
}
```

---

### 3.2 Authentication Endpoints

#### Register User
- **Endpoint:** `POST /api/auth/register`
- **Auth:** None
- **Request Body:**
```json
{
  "name": "Alice Johnson",
  "email": "alice@example.com",
  "password": "Password123!"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "_id": "67456789abcdef0123456789",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER",
      "createdAt": "2026-11-26T06:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Error Responses:**
  - `400 Bad Request`: Email already registered or invalid inputs.

#### Login User
- **Endpoint:** `POST /api/auth/login`
- **Auth:** None
- **Request Body:**
```json
{
  "email": "alice@example.com",
  "password": "Password123!"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "_id": "67456789abcdef0123456789",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```
- **Error Responses:**
  - `401 Unauthorized`: Invalid credentials.

#### Get Current User (`Me`)
- **Endpoint:** `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "67456789abcdef0123456789",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER"
    }
  }
}
```

---

### 3.3 Ticket Endpoints

#### Create Ticket
- **Endpoint:** `POST /api/tickets`
- **Headers:** `Authorization: Bearer <token>`
- **Request Body:**
```json
{
  "title": "Cannot access billing portal",
  "description": "Every time I click the invoices tab I get a 500 error page.",
  "category": "BILLING",
  "priority": "HIGH"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "message": "Ticket created successfully",
  "data": {
    "_id": "67456789abcdef0123456790",
    "title": "Cannot access billing portal",
    "description": "Every time I click the invoices tab I get a 500 error page.",
    "category": "BILLING",
    "priority": "HIGH",
    "status": "OPEN",
    "createdBy": "67456789abcdef0123456789",
    "assignedTo": null,
    "createdAt": "2026-11-26T06:05:00.000Z",
    "updatedAt": "2026-11-26T06:05:00.000Z"
  }
}
```

#### Get User Tickets
- **Endpoint:** `GET /api/tickets`
- **Headers:** `Authorization: Bearer <token>`
- **Query Parameters:**
  - `status`: `OPEN` | `IN_PROGRESS` | `RESOLVED` | `CLOSED`
  - `priority`: `LOW` | `MEDIUM` | `HIGH` | `URGENT`
  - `category`: `TECHNICAL` | `BILLING` | `GENERAL` | `OTHER`
  - `search`: Keyword string
  - `page`: Integer (default: 1)
  - `limit`: Integer (default: 10)
  - `sortBy`: Field name (default: `createdAt`)
  - `sortOrder`: `asc` | `desc` (default: `desc`)
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "tickets": [ ... ],
    "pagination": {
      "total": 12,
      "page": 1,
      "limit": 10,
      "totalPages": 2
    }
  }
}
```

#### Update Ticket Details (Customer)
- **Endpoint:** `PATCH /api/tickets/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Request Body:**
```json
{
  "title": "Updated Ticket Title",
  "description": "Updated detailed description of the problem."
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Ticket updated successfully",
  "data": { ... }
}
```
- **Error Responses:**
  - `400 Bad Request`: Ticket is not in `OPEN` status.
  - `404 Not Found`: Ticket not found or caller is not owner.

#### Delete Ticket
- **Endpoint:** `DELETE /api/tickets/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Ticket deleted successfully"
}
```
- **Error Responses:**
  - `400 Bad Request`: Ticket cannot be deleted because it is not `OPEN`.

---

### 3.4 Comments & Activity Endpoints

#### Add Comment
- **Endpoint:** `POST /api/tickets/:id/comments`
- **Headers:** `Authorization: Bearer <token>`
- **Request Body:**
```json
{
  "message": "Here is an updated screenshot showing the error."
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "message": "Comment added successfully",
  "data": {
    "_id": "67456789abcdef0123456799",
    "ticket": "67456789abcdef0123456790",
    "author": {
      "_id": "67456789abcdef0123456789",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "USER"
    },
    "message": "Here is an updated screenshot showing the error.",
    "createdAt": "2026-11-26T06:10:00.000Z"
  }
}
```

#### Get Ticket Activity Logs
- **Endpoint:** `GET /api/tickets/:id/activity`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "67456789abcdef0123456792",
      "action": "STATUS_CHANGED",
      "actor": {
        "name": "Admin Support",
        "role": "ADMIN"
      },
      "details": {
        "oldStatus": "OPEN",
        "newStatus": "IN_PROGRESS"
      },
      "createdAt": "2026-11-26T06:08:00.000Z"
    }
  ]
}
```

---

### 3.5 Administrative Endpoints

#### Admin Dashboard Stats
- **Endpoint:** `GET /api/admin/dashboard`
- **Headers:** `Authorization: Bearer <admin_token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 45,
    "open": 12,
    "inProgress": 18,
    "resolved": 10,
    "closed": 5,
    "priorityCounts": {
      "LOW": 10,
      "MEDIUM": 20,
      "HIGH": 12,
      "URGENT": 3
    }
  }
}
```

#### Admin Update Ticket (Status / Priority)
- **Endpoint:** `PATCH /api/admin/tickets/:id`
- **Headers:** `Authorization: Bearer <admin_token>`
- **Request Body:**
```json
{
  "status": "RESOLVED",
  "priority": "MEDIUM"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Ticket updated successfully",
  "data": { ... }
}
```

#### Admin Assign Ticket
- **Endpoint:** `PATCH /api/admin/tickets/:id/assign`
- **Headers:** `Authorization: Bearer <admin_token>`
- **Request Body:**
```json
{
  "assignedTo": "67456789abcdef0123456788"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Ticket assigned successfully",
  "data": { ... }
}
```

---

### 3.6 Notifications Endpoints

#### Get Notifications
- **Endpoint:** `GET /api/notifications`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "_id": "67456789abcdef0123456801",
        "message": "Your ticket #102 status was updated to IN_PROGRESS",
        "type": "STATUS_UPDATED",
        "ticket": "67456789abcdef0123456790",
        "isRead": false,
        "createdAt": "2026-11-26T06:08:00.000Z"
      }
    ],
    "unreadCount": 1
  }
}
```

#### Mark Single Notification As Read
- **Endpoint:** `PATCH /api/notifications/:id/read`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

#### Mark All Notifications As Read
- **Endpoint:** `PATCH /api/notifications/read-all`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "All notifications marked as read"
}
```
