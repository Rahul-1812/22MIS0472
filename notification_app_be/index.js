require('dotenv').config({ path: '../.env' });
const { Log } = require('./logging_middleware/logger');

// Priority map
function getPriority(type) {
    if (type === "Placement") return 3;
    if (type === "Result") return 2;
    if (type === "Event") return 1;
    return 0;
}

async function fetchAndSortNotifications() {
    try {
        const token = process.env.ACCESS_TOKEN;
        if (!token) {
            throw new Error("ACCESS_TOKEN is not defined in .env");
        }

        // Fetch notifications from the evaluation service API
        const response = await fetch('http://4.224.186.213/evaluation-service/notifications', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch notifications: ${response.statusText}`);
        }

        const data = await response.json();
        
        // Log the action using the custom middleware
        await Log("backend", "info", "service", "top notifications fetched");

        // The exact structure of data is unknown, but let's assume it's an array or has a data property
        const notifications = Array.isArray(data) ? data : (data.data || data.notifications || []);

        // Sort by Priority first (descending), then by Timestamp (descending)
        notifications.sort((a, b) => {
            const priorityA = getPriority(a.Type || a.type);
            const priorityB = getPriority(b.Type || b.type);

            if (priorityA !== priorityB) {
                return priorityB - priorityA; // Highest priority first
            }

            // If priority is same, sort by timestamp (newest first)
            const timeA = new Date(a.Timestamp || a.createdAt || a.created_at).getTime();
            const timeB = new Date(b.Timestamp || b.createdAt || b.created_at).getTime();
            return timeB - timeA;
        });

        // Get top 10
        const top10 = notifications.slice(0, 10);

        console.log("----- TOP 10 PRIORITY NOTIFICATIONS -----");
        console.dir(top10, { depth: null });
        return top10;

    } catch (err) {
        console.error("Error fetching notifications:", err);
    }
}

fetchAndSortNotifications();
