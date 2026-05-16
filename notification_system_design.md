Notification System Design

Stage 1
1. REST API Design
2. Get User Notifications
3. Mark Notification as Read
4. Delete Notification

Stage 2

Database Selection
                   PostgreSQL
Scaling Problems & Solutions


Stage 3

Query Analysis
Indexing Strategy
Placement Notifications Query (Last 7 Days)

 
Stage 4

Performance Optimization Strategies


Stage 5

Scalable System Design


    try:
        push_to_app(job.student_id, job.message)
    except Exception:
        log_failure(job)
```
