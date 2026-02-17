import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  TextField,
  Alert,
  Grid,
  Tabs,
  Tab,
} from '@mui/material';
import axios from 'axios';

interface Attachment {
  originalName: string;
  filename: string;
  size: number;
  mimetype: string;
  uploadedAt: string;
}

interface Meeting {
  id: string;
  topic: string;
  duration: number;
  join_url: string;
  created_at: string;
  created_by: string;
  instructor: string;
  class_date: string;
  status: 'scheduled' | 'started' | 'ended' | 'missed';
  started_at?: string | null;
  ended_at?: string | null;
  participants?: string[];
  attachments?: Attachment[];
}

interface RecordedSession {
  id: string;
  sessionName: string;
  instructor: string;
  uploadedAt: string;
  videoFile: {
    originalName: string;
    filename: string;
    size: number;
    mimetype: string;
  };
  attachments?: Attachment[];
}

const UserDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [recordedSessions, setRecordedSessions] = useState<RecordedSession[]>([]);
  const [activeTab, setActiveTab] = useState(0); // 0: Join Meeting, 1: All Meetings, 2: Recorded Sessions
  const [joinMeeting, setJoinMeeting] = useState({
    meetingId: '',
    password: '',
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMeetings();
    fetchRecordedSessions();
  }, []);

  const fetchMeetings = async () => {
    try {
      setError(null);
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5001/api/zoom/public-meetings', {
        headers: { 'x-auth-token': token },
      });

      setMeetings(response.data);
    } catch (err: any) {
      console.error('Error fetching meetings:', err);
      if (err.response?.status === 403) {
        setError('Access denied. Please contact administrator.');
      } else {
        setError('Failed to load meetings. Please try again.');
      }
    }
  };

  const handleJoinMeeting = () => {
    if (!joinMeeting.meetingId) {
      setError('Please enter a meeting ID');
      return;
    }
    setError(null);
    window.open(`https://zoom.us/j/${joinMeeting.meetingId}`, '_blank');
  };

  const joinMeetingFromList = async (meeting: Meeting) => {
    try {
      const token = localStorage.getItem('token');
      const userEmail = JSON.parse(localStorage.getItem('user') || '{}').email || '';

      // Mark user as joined
      await axios.post(
        `http://localhost:5001/api/zoom/join-meeting/${meeting.id}`,
        {},
        {
          headers: { 'x-auth-token': token }
        }
      );

      // Update local state
      setMeetings(meetings.map(m => {
        if (m.id === meeting.id) {
          const participants = m.participants || [];
          if (!participants.includes(userEmail)) {
            return { ...m, participants: [...participants, userEmail] };
          }
        }
        return m;
      }));

      // Open meeting
      window.open(meeting.join_url, '_blank');
    } catch (error) {
      console.error('Error joining meeting:', error);
      setError('Failed to join meeting');
    }
  };

  const getMeetingStatus = (meeting: Meeting) => {
    const userEmail = JSON.parse(localStorage.getItem('user') || '{}').email || '';
    const participants = meeting.participants || [];
    const hasJoined = participants.includes(userEmail);

    if (meeting.status === 'scheduled') {
      return { text: 'Scheduled', color: '#e91e63', bgColor: '#ffebee' };
    } else if (meeting.status === 'started') {
      return hasJoined
        ? { text: 'Joined', color: '#4caf50', bgColor: '#e8f5e8' }
        : { text: 'Live - Join Now!', color: '#ff9800', bgColor: '#fff3e0' };
    } else if (meeting.status === 'ended') {
      return hasJoined
        ? { text: 'Attended', color: '#9c27b0', bgColor: '#f3e5f5' }
        : { text: 'Missed', color: '#f44336', bgColor: '#ffebee' };
    }
    return { text: 'Unknown', color: '#757575', bgColor: '#f5f5f5' };
  };

  const fetchRecordedSessions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5001/api/public-recorded-sessions', {
        headers: { 'x-auth-token': token }
      });
      setRecordedSessions(response.data);
    } catch (error) {
      console.error('Error fetching recorded sessions:', error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    delete axios.defaults.headers.common['x-auth-token'];
    navigate('/login');
  };

  const handleDownloadFile = async (filename: string, originalName: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5001/api/download/${filename}`, {
        headers: { 'x-auth-token': token },
        responseType: 'blob'
      });

      // Create blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', originalName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading file:', err);
      setError('Failed to download file');
    }
  };

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4" component="h1">
            User Dashboard
          </Typography>
          <Button variant="outlined" color="secondary" onClick={handleLogout}>
            Logout
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <Paper elevation={3} sx={{ mb: 3 }}>
          <Tabs value={activeTab} onChange={(e, newValue) => setActiveTab(newValue)} variant="fullWidth">
            <Tab label="Join Meeting" />
            <Tab label="All Meetings" />
            <Tab label="Recorded Sessions" />
          </Tabs>
        </Paper>

        {/* Tab 0: Join Meeting */}
        {activeTab === 0 && (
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
        )}

        {/* Tab 1: All Meetings */}
        {activeTab === 1 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              All Meetings
            </Typography>
          <Grid container spacing={3}>
            {meetings.map((meeting) => {
              const statusInfo = getMeetingStatus(meeting);
              const userEmail = JSON.parse(localStorage.getItem('user') || '{}').email || '';
              const participants = meeting.participants || [];
              const hasJoined = participants.includes(userEmail);

              return (
                <Grid item xs={12} sm={6} md={4} key={meeting.id}>
                  <Paper
                    elevation={2}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      backgroundColor: statusInfo.bgColor,
                      border: `2px solid ${statusInfo.color}`,
                      opacity: meeting.status === 'ended' && !hasJoined ? 0.7 : 1
                    }}
                  >
                    <Box sx={{ mb: 2 }}>
                      <Typography
                        variant="h6"
                        sx={{
                          backgroundColor: statusInfo.color,
                          color: 'white',
                          p: 1,
                          borderRadius: 1,
                          textAlign: 'center',
                          fontSize: '0.9rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {meeting.topic}
                      </Typography>
                    </Box>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Class Date:</strong> {meeting.class_date ? new Date(meeting.class_date).toLocaleDateString() : 'Not set'}
                    </Typography>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Duration:</strong> {meeting.duration} minutes
                    </Typography>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Status:</strong> {statusInfo.text}
                    </Typography>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Instructor:</strong> {meeting.instructor || 'Not assigned'}
                    </Typography>

                    {meeting.attachments && meeting.attachments.length > 0 && (
                      <Box mt={1} mb={2}>
                        <Typography variant="body2" color="primary" gutterBottom>
                          📎 Available Downloads:
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {meeting.attachments.map((file: Attachment, fileIndex: number) => (
                            <Button
                              key={fileIndex}
                              size="small"
                              variant="outlined"
                              color="primary"
                              onClick={() => handleDownloadFile(file.filename, file.originalName)}
                              sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                            >
                              📄 {file.originalName}
                            </Button>
                          ))}
                        </Box>
                      </Box>
                    )}

                    <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {meeting.status === 'scheduled' && (
                        <Button
                          variant="outlined"
                          color="primary"
                          size="small"
                          disabled
                        >
                          Waiting to Start
                        </Button>
                      )}

                      {meeting.status === 'started' && !hasJoined && (
                        <Button
                          variant="contained"
                          color="warning"
                          size="small"
                          onClick={() => joinMeetingFromList(meeting)}
                          sx={{
                            backgroundColor: '#ff9800',
                            '&:hover': { backgroundColor: '#f57c00' },
                            animation: 'pulse 2s infinite'
                          }}
                        >
                          Join Live Meeting
                        </Button>
                      )}

                      {meeting.status === 'started' && hasJoined && (
                        <Button
                          variant="contained"
                          color="success"
                          size="small"
                          onClick={() => window.open(meeting.join_url, '_blank')}
                        >
                          Rejoin Meeting
                        </Button>
                      )}

                      {meeting.status === 'ended' && hasJoined && (
                        <Button
                          variant="outlined"
                          color="success"
                          size="small"
                          disabled
                        >
                          ✓ Attended
                        </Button>
                      )}

                      {meeting.status === 'ended' && !hasJoined && (
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled
                        >
                          ✗ Missed
                        </Button>
                      )}
                    </Box>
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
          </Paper>
        )}

        {/* Tab 2: Recorded Sessions */}
        {activeTab === 2 && (
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Session Recorded Videos
            </Typography>
            <Grid container spacing={3}>
              {recordedSessions.map((session) => (
                <Grid item xs={12} sm={6} md={4} key={session.id}>
                  <Paper
                    elevation={2}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      backgroundColor: '#e3f2fd',
                      border: '2px solid #2196f3'
                    }}
                  >
                    <Box sx={{ mb: 2 }}>
                      <Typography
                        variant="h6"
                        sx={{
                          backgroundColor: '#2196f3',
                          color: 'white',
                          p: 1,
                          borderRadius: 1,
                          textAlign: 'center',
                          fontSize: '0.9rem',
                          fontWeight: 'bold'
                        }}
                      >
                        {session.sessionName}
                      </Typography>
                    </Box>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Instructor:</strong> {session.instructor}
                    </Typography>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Uploaded:</strong> {new Date(session.uploadedAt).toLocaleDateString()}
                    </Typography>

                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Video:</strong> {session.videoFile.originalName}
                    </Typography>

                    {session.attachments && session.attachments.length > 0 && (
                      <Box mt={1} mb={2}>
                        <Typography variant="body2" color="primary" gutterBottom>
                          📎 Available Downloads:
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {session.attachments.map((file: Attachment, fileIndex: number) => (
                            <Button
                              key={fileIndex}
                              size="small"
                              variant="outlined"
                              color="primary"
                              onClick={() => handleDownloadFile(file.filename, file.originalName)}
                              sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                            >
                              📄 {file.originalName}
                            </Button>
                          ))}
                        </Box>
                      </Box>
                    )}

                    <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Button
                        variant="contained"
                        color="primary"
                        size="small"
                        onClick={() => {
                          const token = localStorage.getItem('token');
                          window.open(`http://localhost:5001/api/video/${session.videoFile.filename}?token=${token}`, '_blank');
                        }}
                      >
                        🎥 Watch Video
                      </Button>
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default UserDashboard;