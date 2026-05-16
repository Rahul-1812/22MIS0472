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

## Stage 3

### Query Analysis
The developer's original query:
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```
**Is this query accurate?**
It functions, but using `SELECT *` is bad practice because it fetches more columns than needed, increasing memory and network usage. Sorting by `createdAt ASC` is usually undesired for notifications because users want to see the newest ones first (`DESC`). Finally, fetching *all* unread notifications without a `LIMIT` can overwhelm the system.

**Why is it slow?**
As the database grew to 5 million rows, doing a sequential scan (full table scan) on `user_id` and `is_read` takes too long. Sorting 5 million rows in memory adds further overhead.

**Optimized Query**
```sql
SELECT id, title, message, type, created_at 
FROM notifications
WHERE user_id = 1042 AND is_read = false
ORDER BY created_at DESC
LIMIT 20;
```

### Indexing Strategy
To optimize the computation cost, we should add a **Composite Index** on `(user_id, is_read, created_at DESC)`. 
This allows the database engine to quickly filter by user and read status, and retrieve the data already sorted by creation time, eliminating the sorting overhead.

**Why not index everything?**
Indexing every column is a bad idea because:
1. Indexes take up additional disk space.
2. Every `INSERT`, `UPDATE`, or `DELETE` requires updating the indexes, which slows down write performance significantly. We should only index columns used frequently in `WHERE`, `ORDER BY`, or `JOIN` clauses.

### Placement Notifications Query (Last 7 Days)
```sql
SELECT user_id, title, message, created_at
FROM notifications
WHERE type = 'Placement'
AND created_at >= NOW() - INTERVAL '7 days';
```

## Stage 4

### Performance Optimization Strategies

If notifications are being fetched on every page load, it severely overloads the database and degrades user experience. Here are strategies to solve this:

#### 1. Redis Caching
Cache the unread notifications for active users in a fast in-memory store like Redis.
- **Tradeoffs**:
  - *Pros*: Extremely fast reads, reduces DB load significantly.
  - *Cons*: Cache invalidation can be tricky. There might be a slight delay (eventual consistency) between a new notification being saved to the DB and appearing in the cache. Increased infrastructure complexity.

#### 2. Cursor-based Pagination / Lazy Loading
Instead of fetching all notifications at once, fetch the first 20. Load the next 20 only when the user scrolls down (Infinite Scroll).
- **Tradeoffs**:
  - *Pros*: Very easy to implement, greatly reduces payload size and query execution time.
  - *Cons*: Doesn't solve the issue of the first fetch happening on *every* page load.

#### 3. WebSockets (Real-time Push)
Maintain a persistent WebSocket connection. When a new notification is generated, push it directly to the client. The client can store notifications locally in state (Redux/Zustand) and only fetch from the API when the state is empty (e.g., on hard refresh).
- **Tradeoffs**:
  - *Pros*: Eliminates the need to poll or fetch on every navigation within the app. Provides a real-time experience.
  - *Cons*: Maintaining thousands of open WebSocket connections requires careful scaling and server management.

#### Recommendation
A combination of **WebSockets** (for real-time updates without polling) and **Redis Caching** (to serve the initial load instantly on a hard refresh) is the most effective approach for high scale.

## Stage 5

### Scalable System Design

**Original Pseudocode Shortcomings:**
1. **Synchronous/Sequential execution**: Processing 50,000 students sequentially in a loop will take a massive amount of time and block the server thread.
2. **Lack of fault tolerance**: If the loop crashes midway (e.g., after 200 failures), the remaining 49,800 students won't receive the notification, and there's no way to resume from where it failed.
3. **Coupled operations**: Saving to the DB and sending an email are distinct operations. If email sending fails, it shouldn't prevent the notification from being saved in the DB or pushed to the app.

**Redesigned Approach**
We must decouple these processes using a **Message Queue** (like Kafka or RabbitMQ) and implement an asynchronous worker/consumer model. 
Saving to the DB should happen immediately so the user can see it in-app, while sending emails can be delegated to background workers with a retry mechanism.

**Revised Pseudocode:**

```python
# Producer / API Handler
function notify_all(student_ids: array, message: string):
    # 1. Batch insert into Database for speed
    batch_save_to_db(student_ids, message)
    
    # 2. Push to message queue for asynchronous processing
    for student_id in student_ids:
        job_payload = { "student_id": student_id, "message": message }
        publish_to_queue("email_queue", job_payload)
        publish_to_queue("websocket_queue", job_payload)
    
    return "Notifications triggered successfully"

# Consumer 1: Email Worker (can run on multiple servers)
function email_worker(job):
    try:
        send_email(job.student_id, job.message)
    except Exception:
        # Retry mechanism (e.g., put back in queue or dead-letter queue)
        if job.retries < MAX_RETRIES:
            job.retries += 1
            delay_requeue("email_queue", job, exponential_backoff)
        else:
            log_failure(job)

# Consumer 2: WebSocket Worker
function websocket_worker(job):
    try:
        push_to_app(job.student_id, job.message)
    except Exception:
        log_failure(job)
```
