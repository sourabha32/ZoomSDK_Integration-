import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  List,
  ListItem,
  ListItemText,
  CircularProgress,
  Alert
} from '@mui/material';
import axios from 'axios';

const API_URL = 'http://localhost:5001/api';

const AdminPanel: React.FC = () => {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    // Set default authorization header
    axios.defaults.headers.common['x-auth-token'] = token;

    const fetchMeetings = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_URL}/zoom/meetings`);
        setMeetings(response.data);
      } catch (err) {
        console.error('Error fetching meetings:', err);
        setError('Failed to fetch meetings');
      } finally {
        setLoading(false);
      }
    };

    fetchMeetings();
  }, [navigate]);

  const handleCreateMeeting = async () => {
    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/zoom/create-meeting`, {
        topic: 'New Meeting',
        duration: 60,
        password: Math.random().toString(36).substring(2, 8)
      });
      setMeetings([...meetings, response.data]);
    } catch (err) {
      console.error('Error creating meeting:', err);
      setError('Failed to create meeting');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    delete axios.defaults.headers.common['x-auth-token'];
    navigate('/login');
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box p={3}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Admin Dashboard</Typography>
        <Button variant="contained" color="secondary" onClick={handleLogout}>
          Logout
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Button
        variant="contained"
        color="primary"
        onClick={handleCreateMeeting}
        disabled={loading}
        sx={{ mb: 3 }}
      >
        Create New Meeting
      </Button>

      <Typography variant="h5" gutterBottom>
        Your Meetings
      </Typography>

      <List>
        {meetings.map((meeting) => (
          <ListItem key={meeting.id} divider>
            <ListItemText
              primary={meeting.topic}
              secondary={`Meeting ID: ${meeting.id}`}
            />
            <Button
              variant="outlined"
              color="primary"
              href={meeting.join_url}
              target="_blank"
            >
              Join Meeting
            </Button>
          </ListItem>
        ))}
      </List>
    </Box>
  );
};

export default AdminPanel;