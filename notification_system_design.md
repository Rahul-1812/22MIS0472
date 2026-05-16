# Notification System Design

## Stage 1

### REST API Design

To support a robust notification system, we need REST endpoints for creating, retrieving, updating, and deleting notifications.

**Base URL**: `/api/v1`
**Headers**: `Authorization: Bearer <token>`

#### 1. Create a Notification
- **Endpoint**: `POST /notifications`
- **Description**: Triggered by backend services to create a new notification for a specific user.
- **Request Body**:
```json
{
  "userId": 1042,
  "title": "Placement Drive",
  "message": "A new placement drive for Google is starting tomorrow.",
  "type": "Placement"
}
```
- **Response**: (201 Created)
```json
{
  "id": "uuid-123",
  "message": "Notification created successfully."
}
```

#### 2. Get User Notifications
- **Endpoint**: `GET /notifications`
- **Description**: Fetch notifications for the logged-in user.
- **Query Parameters**:
  - `limit` (default: 20)
  - `page` (default: 1)
  - `notification_type` (Event, Result, Placement)
  - `isRead` (boolean, optional)
- **Response**: (200 OK)
```json
{
  "data": [
    {
      "id": "uuid-123",
      "title": "Placement Drive",
      "message": "A new placement drive for Google is starting tomorrow.",
      "type": "Placement",
      "isRead": false,
      "createdAt": "2023-10-25T10:00:00Z"
    }
  ],
  "pagination": {
    "total": 50,
    "page": 1,
    "limit": 20
  }
}
```

#### 3. Mark Notification as Read
- **Endpoint**: `PUT /notifications/:id/read`
- **Description**: Mark a specific notification as read by the user.
- **Response**: (200 OK)
```json
{
  "message": "Notification marked as read."
}
```

#### 4. Delete Notification
- **Endpoint**: `DELETE /notifications/:id`
- **Description**: Delete a notification.
- **Response**: (200 OK)
```json
{
  "message": "Notification deleted successfully."
}
```

### Real-Time Notification Mechanism
For real-time notifications, a **WebSocket** approach is best.
- **Protocol**: `ws://` or `wss://`
- **Connection**: Clients connect to `wss://api.domain.com/ws/notifications` passing their Bearer token.
- **Event Flow**:
  1. User logs in and establishes a WebSocket connection.
  2. Server maps the connection ID to the user's ID.
  3. When a `POST /notifications` is triggered, the backend creates the DB record and then emits an event `new_notification` through the WebSocket to the specific user's connection.
  4. The frontend listens to `new_notification` and updates the UI without a page reload.

## Stage 2

### Database Selection
**Choice**: PostgreSQL
**Why**: Notifications require strict data integrity and consistency, which relational databases like PostgreSQL excel at (ACID compliance). Since notifications are structured (user, title, message, status), a relational schema perfectly maps to the data model. PostgreSQL also offers excellent indexing (B-Tree, BRIN) and JSONB support if we want to store metadata in the future.

### Database Schema
```sql
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type notification_type NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Scaling Problems & Solutions

As the data volume increases (e.g., millions of rows):
1. **Slow Queries**: Fetching unread notifications will require a full table scan.
   - **Solution**: Implementing Indexes (specifically composite indexes on `user_id`, `is_read`, and `created_at`).
2. **Storage and Memory Overhead**: Massive amounts of data will slow down write speeds and consume significant disk space.
   - **Solution**: Implement Table Partitioning (e.g., partitioning by `created_at` so old notifications can be archived or dropped easily).
3. **Payload Size**: Returning thousands of notifications to the client will crash the app and strain network bandwidth.
   - **Solution**: Cursor-based Pagination limits data transfer to small, manageable chunks.

### Sample Queries
```sql
-- Create a new notification
INSERT INTO notifications (user_id, title, message, type)
VALUES (1042, 'Placement Drive', 'New drive tomorrow', 'Placement');

-- Fetch unread notifications for a user
SELECT id, title, message, type, created_at
FROM notifications
WHERE user_id = 1042 AND is_read = false
ORDER BY created_at DESC
LIMIT 20;
```
