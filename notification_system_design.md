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
