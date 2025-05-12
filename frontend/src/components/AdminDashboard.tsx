import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  TextField,
  Button,
  Paper,
  Grid,
  Box,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Dialog,
} from '@mui/material';
import axios from 'axios';
import ZoomMeeting from './ZoomMeeting';

const API_URL = 'http://localhost:5001/api';

interface Meeting {
  id: string;
  topic: string;
  duration: number;
  password: string;
  join_url: string;
  start_url: string;
}

const AdminDashboard: React.FC = () => {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [newMeeting, setNewMeeting] = useState({
    topic: '',
    duration: 30,
    password: ''
  });
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [showZoomMeeting, setShowZoomMeeting] = useState(false);

  useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/zoom/meetings`, {
        headers: { 'x-auth-token': token }
      });
      setMeetings(response.data);
    } catch (error) {
      console.error('Error fetching meetings:', error);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API_URL}/zoom/create-meeting`,
        newMeeting,
        {
          headers: { 'x-auth-token': token }
        }
      );
      setMeetings([...meetings, response.data]);
      setNewMeeting({ topic: '', duration: 30, password: '' });
    } catch (error) {
      console.error('Error creating meeting:', error);
    }
  };

  const startMeeting = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setShowZoomMeeting(true);
  };

  const handleCloseZoomMeeting = () => {
    setShowZoomMeeting(false);
    setSelectedMeeting(null);
  };

  return (
    <Container maxWidth="md">
      <Box my={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Admin Dashboard
        </Typography>

        <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
          <Typography variant="h6" gutterBottom>
            Create New Meeting
          </Typography>
          <form onSubmit={handleCreateMeeting}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Meeting Topic"
                  value={newMeeting.topic}
                  onChange={(e) => setNewMeeting({ ...newMeeting, topic: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  type="number"
                  label="Duration (minutes)"
                  value={newMeeting.duration}
                  onChange={(e) => setNewMeeting({ ...newMeeting, duration: parseInt(e.target.value) })}
                  required
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Password"
                  value={newMeeting.password}
                  onChange={(e) => setNewMeeting({ ...newMeeting, password: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <Button type="submit" variant="contained" color="primary">
                  Create Meeting
                </Button>
              </Grid>
            </Grid>
          </form>
        </Paper>

        <Paper elevation={3} sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Scheduled Meetings
          </Typography>
          <List>
            {meetings.map((meeting) => (
              <ListItem key={meeting.id} divider>
                <ListItemText
                  primary={meeting.topic}
                  secondary={
                    <Box component="span">
                      <Typography variant="body2" component="span" display="block">
                        Duration: {meeting.duration} minutes
                      </Typography>
                      <Typography variant="body2" component="span" display="block">
                        Password: {meeting.password}
                      </Typography>
                      <Typography variant="body2" component="span" display="block">
                        Meeting ID: {meeting.id}
                      </Typography>
                    </Box>
                  }
                />
                <ListItemSecondaryAction>
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={() => startMeeting(meeting)}
                  >
                    Start Meeting
                  </Button>
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </Paper>

        <Dialog
          open={showZoomMeeting}
          onClose={handleCloseZoomMeeting}
          fullScreen
        >
          {selectedMeeting && (
            <ZoomMeeting
              meetingNumber={selectedMeeting.id}
              userName="Admin"
              passWord={selectedMeeting.password}
              apiKey={process.env.REACT_APP_ZOOM_API_KEY || ''}
              leaveUrl={window.location.origin}
            />
          )}
        </Dialog>
      </Box>
    </Container>
  );
};

export default AdminDashboard; 