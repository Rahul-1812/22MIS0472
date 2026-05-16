import React, { useState, useEffect } from 'react';
import { 
  Container, Typography, Box, Tabs, Tab, List, ListItem, 
  ListItemText, Chip, CircularProgress, Select, MenuItem, 
  FormControl, InputLabel, Paper 
} from '@mui/material';

const API_URL = 'http://4.224.186.213/evaluation-service/notifications';
const ACCESS_TOKEN = import.meta.env.VITE_ACCESS_TOKEN || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJNYXBDbGFpbXMiOnsiYXVkIjoiaHR0cDovLzIwLjI0NC41Ni4xNDQvZXZhbHVhdGlvbi1zZXJ2aWNlIiwiZW1haWwiOiJyYWh1bGR1cmFpMjExOEBnbWFpbC5jb20iLCJleHAiOjE3Nzg5Mjk4ODQsImlhdCI6MTc3ODkyODk4NCwiaXNzIjoiQWZmb3JkIE1lZGljYWwgVGVjaG5vbG9naWVzIFByaXZhdGUgTGltaXRlZCIsImp0aSI6IjI1NTc0ODlhLTFiNTUtNDNlNC05YmNhLWMxNDVmZjU0OGMxMSIsImxvY2FsZSI6ImVuLUlOIiwibmFtZSI6InJhaHVsIGR1cmFpIiwic3ViIjoiOWIyZTA2YjItZmQ4OC00MDY3LTkxMWMtMTY4Mjc0NDVjZDViIn0sImVtYWlsIjoicmFodWxkdXJhaTIxMThAZ21haWwuY29tIiwibmFtZSI6InJhaHVsIGR1cmFpIiwicm9sbE5vIjoiMjJtaXMwNDcyIiwiYWNjZXNzQ29kZSI6IlNmRnVXZyIsImNsaWVudElEIjoiOWIyZTA2YjItZmQ4OC00MDY3LTkxMWMtMTY4Mjc0NDVjZDViIiwiY2xpZW50U2VjcmV0IjoibXJZcHZ0UlFBa2tqS2FBcyJ9.Gdh7UMVB0Unj8GkPIU1P0icEkETe6vf4DvN4Er-fYkA";

function getPriority(type) {
  const t = type || "";
  if (t.toLowerCase() === "placement") return 3;
  if (t.toLowerCase() === "result") return 2;
  if (t.toLowerCase() === "event") return 1;
  return 0;
}

export default function App() {
  const [tabIndex, setTabIndex] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('All');
  const [viewedIds, setViewedIds] = useState(() => {
    const saved = localStorage.getItem('viewedNotifications');
    return saved ? JSON.parse(saved) : {};
  });

  const fetchNotifications = async (type = 'All') => {
    setLoading(true);
    let url = API_URL;
    if (type !== 'All') {
      url += `?notification_type=${type}`;
    }
    
    try {
      const res = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${ACCESS_TOKEN}`
        }
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.data || []);
      setNotifications(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
    
    // Log to backend logger middleware
    fetch('http://localhost:3001/log', { // Assume we might route via backend or direct
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stack: "frontend",
        level: "info",
        package: "component",
        message: "notifications loaded"
      })
    }).catch(e => console.log("Logger not reachable"));
  };

  useEffect(() => {
    fetchNotifications(filterType);
  }, [filterType]);

  const markAsViewed = (id) => {
    if (!viewedIds[id]) {
      const newViewed = { ...viewedIds, [id]: true };
      setViewedIds(newViewed);
      localStorage.setItem('viewedNotifications', JSON.stringify(newViewed));
    }
  };

  // Priority sorting logic
  const priorityNotifications = [...notifications].sort((a, b) => {
    const pA = getPriority(a.Type || a.type);
    const pB = getPriority(b.Type || b.type);
    if (pA !== pB) return pB - pA;
    const tA = new Date(a.Timestamp || a.createdAt).getTime();
    const tB = new Date(b.Timestamp || b.createdAt).getTime();
    return tB - tA;
  }).slice(0, 10);

  const displayedNotifications = tabIndex === 0 ? notifications : priorityNotifications;

  return (
    <Container maxWidth="md" sx={{ mt: 4 }}>
      <Typography variant="h4" gutterBottom fontWeight="bold" color="primary">
        Notification Center
      </Typography>
      
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabIndex} onChange={(e, newValue) => setTabIndex(newValue)}>
          <Tab label="All Notifications" />
          <Tab label="Priority Inbox (Top 10)" />
        </Tabs>
      </Box>

      {tabIndex === 0 && (
        <Box sx={{ mb: 3 }}>
          <FormControl size="small" sx={{ minWidth: 200 }}>
            <InputLabel>Filter by Type</InputLabel>
            <Select
              value={filterType}
              label="Filter by Type"
              onChange={(e) => setFilterType(e.target.value)}
            >
              <MenuItem value="All">All</MenuItem>
              <MenuItem value="Event">Event</MenuItem>
              <MenuItem value="Result">Result</MenuItem>
              <MenuItem value="Placement">Placement</MenuItem>
            </Select>
          </FormControl>
        </Box>
      )}

      {loading ? (
        <Box display="flex" justifyContent="center" mt={4}>
          <CircularProgress />
        </Box>
      ) : (
        <Paper elevation={3} sx={{ borderRadius: 2 }}>
          <List>
            {displayedNotifications.length === 0 && (
              <ListItem>
                <ListItemText primary="No notifications found." />
              </ListItem>
            )}
            {displayedNotifications.map((notif, idx) => {
              const id = notif.ID || notif.id || idx;
              const isViewed = viewedIds[id];
              const type = notif.Type || notif.type || 'Unknown';
              const message = notif.Message || notif.message;
              const timestamp = notif.Timestamp || notif.createdAt;

              return (
                <ListItem 
                  key={id} 
                  divider={idx !== displayedNotifications.length - 1}
                  onMouseEnter={() => markAsViewed(id)}
                  sx={{ 
                    bgcolor: isViewed ? 'transparent' : '#f0f7ff',
                    transition: 'background-color 0.3s ease',
                    cursor: 'pointer',
                    '&:hover': { bgcolor: '#e3f2fd' }
                  }}
                >
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                        <Typography variant="body1" fontWeight={isViewed ? 'normal' : 'bold'}>
                          {message}
                        </Typography>
                        {!isViewed && (
                          <Chip label="New" color="error" size="small" sx={{ height: 20, fontSize: '0.7rem' }} />
                        )}
                      </Box>
                    }
                    secondary={
                      <Box display="flex" alignItems="center" gap={2} mt={1}>
                        <Chip 
                          label={type} 
                          size="small"
                          color={type.toLowerCase() === 'placement' ? 'success' : type.toLowerCase() === 'result' ? 'warning' : 'default'} 
                        />
                        <Typography variant="caption" color="text.secondary">
                          {new Date(timestamp).toLocaleString()}
                        </Typography>
                      </Box>
                    }
                  />
                </ListItem>
              );
            })}
          </List>
        </Paper>
      )}
    </Container>
  );
}
