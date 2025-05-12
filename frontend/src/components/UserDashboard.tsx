import React, { useState, useEffect } from 'react';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  TextField,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material';
import axios from 'axios';

const UserDashboard: React.FC = () => {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [joinMeeting, setJoinMeeting] = useState({
    meetingId: '',
    password: '',
  });

  useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/zoom/meetings', {
        headers: { 'x-auth-token': token },
      });
      setMeetings(response.data);
    } catch (err) {
      console.error('Error fetching meetings:', err);
    }
  };

  const handleJoinMeeting = () => {
    window.open(`https://zoom.us/j/${joinMeeting.meetingId}`, '_blank');
  };

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          User Dashboard
        </Typography>

        <Paper sx={{ p: 3, mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Join Meeting
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
            <TextField
              label="Meeting ID"
              value={joinMeeting.meetingId}
              onChange={(e) =>
                setJoinMeeting({ ...joinMeeting, meetingId: e.target.value })
              }
            />
            <TextField
              label="Password"
              type="password"
              value={joinMeeting.password}
              onChange={(e) =>
                setJoinMeeting({ ...joinMeeting, password: e.target.value })
              }
            />
          </Box>
          <Button
            variant="contained"
            color="primary"
            onClick={handleJoinMeeting}
          >
            Join Meeting
          </Button>
        </Paper>

        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Available Meetings
          </Typography>
          <List>
            {meetings.map((meeting, index) => (
              <React.Fragment key={meeting.id}>
                <ListItem>
                  <ListItemText
                    primary={meeting.topic}
                    secondary={`Duration: ${meeting.duration} minutes`}
                  />
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={() => window.open(`https://zoom.us/j/${meeting.id}`, '_blank')}
                  >
                    Join Meeting
                  </Button>
                </ListItem>
                {index < meetings.length - 1 && <Divider />}
              </React.Fragment>
            ))}
          </List>
        </Paper>
      </Box>
    </Container>
  );
};

export default UserDashboard; 