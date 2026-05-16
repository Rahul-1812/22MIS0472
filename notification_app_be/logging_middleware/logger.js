require('dotenv').config({ path: '../../.env' }); // Since it's inside notification_app_be/logging_middleware
// Using native fetch in Node 18+

async function Log(stack, level, pkg, message) {
  try {
    const response = await fetch('http://4.224.186.213/evaluation-service/logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.ACCESS_TOKEN}`
      },
      body: JSON.stringify({
        stack: stack,
        level: level,
        package: pkg,
        message: message
      })
    });

    if (!response.ok) {
       console.error("Log failed with status", response.status);
    }
  } catch (error) {
    console.error("Failed to send log:", error);
  }
}

module.exports = { Log };
