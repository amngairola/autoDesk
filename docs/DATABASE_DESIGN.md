# Database Design – AutoDesk Support Ticket Management System

## 1. Database Paradigm & Selection Rationale

AutoDesk utilizes **MongoDB** as its persistent document database, managed via the **Mongoose ODM**.

### Why Document-Oriented NoSQL for Support Tickets?
1. **Rich Document Representation:** Support tickets inherently group hierarchical and polymorphic data (structured metadata, rich descriptions, comments, and event payloads) that map naturally to JSON documents.
2. **Schema Evolution:** Allows straightforward extension of categories, priority levels, and flexible `details` objects for activity logs without costly schema migrations.
3. **Mongoose ODM Governance:** Mongoose enforces schema validation, type safety, relationship population (`ref`), lifecycle hooks, and index declarations at the application level.

---

## 2. Entity Relationship (ER) Diagram

```mermaid
erDiagram
    USER ||--o{ TICKET : "creates (createdBy)"
    USER ||--o{ TICKET : "assigned to (assignedTo)"
    USER ||--o{ COMMENT : "writes (author)"
    USER ||--o{ NOTIFICATION : "receives (recipient)"
    USER ||--o{ ACTIVITY_LOG : "triggers (actor)"

    TICKET ||--o{ COMMENT : "contains (ticket)"
    TICKET ||--o{ NOTIFICATION : "generates (ticket)"
    TICKET ||--o{ ACTIVITY_LOG : "audited by (ticket)"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password
        string role
        date createdAt
        date updatedAt
    }

    TICKET {
        ObjectId _id PK
        string title
        string description
        string category
        string priority
        string status
        ObjectId createdBy FK
        ObjectId assignedTo FK
        date createdAt
        date updatedAt
    }

    COMMENT {
        ObjectId _id PK
        ObjectId ticket FK
        ObjectId author FK
        string message
        date createdAt
        date updatedAt
    }

    NOTIFICATION {
        ObjectId _id PK
        ObjectId recipient FK
        ObjectId ticket FK
        string message
        string type
        boolean isRead
        date createdAt
        date updatedAt
    }

    ACTIVITY_LOG {
        ObjectId _id PK
        ObjectId ticket FK
        ObjectId actor FK
        string action
        object details
        date createdAt
        date updatedAt
    }
```

---

## 3. Detailed Schema Specifications

### 3.1 Users Collection (`users`)
Stores user identities, credentials, and role authorizations.

| Field | Type | Required | Constraints & Defaults | Description |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto-generated Primary Key | Unique user identifier. |
| `name` | `String` | Yes | Trimmed, 2–100 characters | Full name of the user. |
| `email` | `String` | Yes | Unique index, lowercase, RFC 5322 regex match | Unique login email address. |
| `password` | `String` | Yes | Min 6 chars, `select: false` (hidden by default) | 10-round bcrypt hashed password. |
| `role` | `String` | Yes | Enum: `['USER', 'ADMIN']`, default: `'USER'` | Access control role. |
| `createdAt` | `Date` | Yes | Managed by Mongoose `timestamps: true` | Record creation timestamp. |
| `updatedAt` | `Date` | Yes | Managed by Mongoose `timestamps: true` | Last update timestamp. |

- **Security Note:** The `password` field is configured with `select: false` to ensure password hashes are omitted from all default queries. JSON transformations also strip `password` and `__v`.

---

### 3.2 Tickets Collection (`tickets`)
The core domain entity managing issue tracking and triage.

| Field | Type | Required | Constraints & Defaults | Description |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto-generated Primary Key | Unique ticket identifier. |
| `title` | `String` | Yes | Trimmed, 3–150 characters | Brief summary of the issue. |
| `description`| `String` | Yes | Trimmed, 10–5000 characters | Comprehensive details of the request. |
| `category` | `String` | Yes | Enum: `['TECHNICAL', 'BILLING', 'GENERAL', 'OTHER']` | Classification category. |
| `priority` | `String` | Yes | Enum: `['LOW', 'MEDIUM', 'HIGH', 'URGENT']`, default: `'MEDIUM'` | Severity priority tier. |
| `status` | `String` | Yes | Enum: `['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']`, default: `'OPEN'` | Current lifecycle state. |
| `createdBy` | `ObjectId` | Yes | Ref: `'User'` | Foreign reference to ticket owner. |
| `assignedTo` | `ObjectId` | No | Ref: `'User'`, default: `null` | Foreign reference to assigned staff. |
| `createdAt` | `Date` | Yes | Mongoose `timestamps: true` | Timestamp of submission. |
| `updatedAt` | `Date` | Yes | Mongoose `timestamps: true` | Timestamp of latest mutation. |

---

### 3.3 Comments Collection (`comments`)
Maintains conversational messages between ticket owners and support agents.

| Field | Type | Required | Constraints & Defaults | Description |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto-generated Primary Key | Unique comment identifier. |
| `ticket` | `ObjectId` | Yes | Ref: `'Ticket'`, indexed | Associated ticket reference. |
| `author` | `ObjectId` | Yes | Ref: `'User'` | Author of the comment. |
| `message` | `String` | Yes | Trimmed, 1–2000 characters | Text message content. |
| `createdAt` | `Date` | Yes | Mongoose `timestamps: true` | Submission timestamp. |
| `updatedAt` | `Date` | Yes | Mongoose `timestamps: true` | Mutation timestamp. |

---

### 3.4 Notifications Collection (`notifications`)
Stores user-specific in-app notifications generated by ticket events.

| Field | Type | Required | Constraints & Defaults | Description |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto-generated Primary Key | Unique notification identifier. |
| `recipient` | `ObjectId` | Yes | Ref: `'User'`, indexed | User intended to receive alert. |
| `ticket` | `ObjectId` | Yes | Ref: `'Ticket'` | Associated ticket reference. |
| `message` | `String` | Yes | Trimmed | Notification text. |
| `type` | `String` | Yes | Enum: `['TICKET_CREATED', 'STATUS_UPDATED', 'PRIORITY_UPDATED', 'NEW_COMMENT', 'TICKET_ASSIGNED', 'TICKET_RESOLVED', 'TICKET_DELETED']` | Event trigger type. |
| `isRead` | `Boolean` | Yes | Default: `false`, indexed | Read/unread state flag. |
| `createdAt` | `Date` | Yes | Mongoose `timestamps: true` | Dispatch timestamp. |
| `updatedAt` | `Date` | Yes | Mongoose `timestamps: true` | State update timestamp. |

---

### 3.5 Activity Logs Collection (`activitylogs`)
Maintains an immutable historical audit trail of ticket events.

| Field | Type | Required | Constraints & Defaults | Description |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto-generated Primary Key | Unique log entry identifier. |
| `ticket` | `ObjectId` | Yes | Ref: `'Ticket'`, indexed | Associated ticket reference. |
| `actor` | `ObjectId` | Yes | Ref: `'User'` | User or admin who performed the action. |
| `action` | `String` | Yes | Enum: `['TICKET_CREATED', 'TICKET_UPDATED', 'PRIORITY_CHANGED', 'STATUS_CHANGED', 'COMMENT_ADDED', 'TICKET_RESOLVED', 'TICKET_DELETED']` | System action descriptor. |
| `details` | `Mixed` | No | Default: `{}` | Snapshot of changes (e.g. `{ from: 'OPEN', to: 'RESOLVED' }`). |
| `createdAt` | `Date` | Yes | Mongoose `timestamps: true` | Event timestamp. |
| `updatedAt` | `Date` | Yes | Mongoose `timestamps: true` | Record timestamp. |

---

## 4. Indexing Strategy

Carefully selected indexes optimize query performance without unnecessary write overhead:

| Collection | Index Key | Index Type | Query Optimization Target |
| :--- | :--- | :--- | :--- |
| **users** | `{ email: 1 }` | Unique B-Tree | High-speed user authentication and duplicate email prevention. |
| **tickets** | `{ createdBy: 1, createdAt: -1 }` | Compound B-Tree | Optimizes user dashboard queries (`fetch tickets for user X sorted newest first`). |
| **tickets** | `{ status: 1, priority: 1 }` | Compound B-Tree | Optimizes admin queue filtering by status and priority tiers. |
| **tickets** | `{ createdAt: -1 }` | Single-field B-Tree | Global ticket feed sorting. |
| **tickets** | `{ title: "text", description: "text" }` | MongoDB Text Index | Full-text keyword search across tickets. |
| **comments**| `{ ticket: 1, createdAt: 1 }` | Compound B-Tree | Optimizes fetching conversational threads chronologically for a ticket. |
| **notifications** | `{ recipient: 1, isRead: 1, createdAt: -1 }` | Compound B-Tree | Rapid retrieval of unread notifications for a specific user. |
| **activitylogs** | `{ ticket: 1, createdAt: -1 }` | Compound B-Tree | Fast retrieval of the chronological audit timeline for a ticket. |

---

## 5. Data Integrity & Cascading Rules

### Ticket Deletion Invariant
When an eligible ticket (status `OPEN`) is deleted:
1. **Associated Comments:** Automatically purged using `Comment.deleteMany({ ticket: ticketId })`.
2. **Associated Notifications:** Automatically purged using `Notification.deleteMany({ ticket: ticketId })` to avoid dead links in user notification centers.
3. **Audit History Retention:** The `ActivityLog` records are intentionally **retained** with an appended `TICKET_DELETED` entry to preserve compliance and security audit trails.
