import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Tabs,
  Tab,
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
  created_at: string;
  created_by: string;
  instructor: string;
  class_date: string;
  status: 'scheduled' | 'started' | 'ended' | 'missed';
  started_at?: string | null;
  ended_at?: string | null;
  participants?: string[];
  attachments?: Array<{
    originalName: string;
    filename: string;
    size: number;
    mimetype: string;
    uploadedAt: string;
  }>;
}

interface RecordedSession {
  id: string;
  sessionName: string;
  instructor: string;
  uploadedAt: string;
  uploadedBy: string;
  videoFile: {
    originalName: string;
    filename: string;
    size: number;
    mimetype: string;
  };
  attachments?: Array<{
    originalName: string;
    filename: string;
    size: number;
    mimetype: string;
    uploadedAt: string;
  }>;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [newMeeting, setNewMeeting] = useState({
    topic: '',
    duration: 30,
    password: '',
    instructor: '',
    class_date: new Date().toISOString().split('T')[0] // Default to today
  });
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);
  const [instructors, setInstructors] = useState<string[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [showZoomMeeting, setShowZoomMeeting] = useState(false);
  const [activeTab, setActiveTab] = useState(0); // 0: Create Meeting, 1: All Meetings, 2: Upload Session, 3: Recorded Sessions

  // Recorded Sessions state
  const [recordedSessions, setRecordedSessions] = useState<RecordedSession[]>([]);
  const [newSession, setNewSession] = useState({
    sessionName: '',
    instructor: ''
  });
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [selectedSessionFiles, setSelectedSessionFiles] = useState<FileList | null>(null);

  useEffect(() => {
    fetchMeetings();
    fetchInstructors();
    fetchRecordedSessions();
  }, []);

  const fetchInstructors = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/instructors`, {
        headers: { 'x-auth-token': token }
      });
      setInstructors(response.data);
      // Set default instructor if available
      if (response.data.length > 0 && !newMeeting.instructor) {
        setNewMeeting(prev => ({ ...prev, instructor: response.data[0] }));
      }
    } catch (error) {
      console.error('Error fetching instructors:', error);
    }
  };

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

      // Create FormData for file upload
      const formData = new FormData();
      formData.append('topic', newMeeting.topic);
      formData.append('duration', newMeeting.duration.toString());
      formData.append('password', newMeeting.password);
      formData.append('instructor', newMeeting.instructor);
      formData.append('class_date', newMeeting.class_date);

      // Add files if selected
      if (selectedFiles) {
        for (let i = 0; i < selectedFiles.length; i++) {
          formData.append('attachments', selectedFiles[i]);
        }
      }

      const response = await axios.post(
        `${API_URL}/zoom/create-meeting`,
        formData,
        {
          headers: {
            'x-auth-token': token,
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      setMeetings([...meetings, response.data]);
      setNewMeeting({
        topic: '',
        duration: 30,
        password: '',
        instructor: instructors[0] || '',
        class_date: new Date().toISOString().split('T')[0]
      });
      setSelectedFiles(null);

      // Reset file input
      const fileInput = document.getElementById('file-upload') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch (error) {
      console.error('Error creating meeting:', error);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedFiles(e.target.files);
  };

  const startMeeting = async (meeting: Meeting) => {
    try {
      const token = localStorage.getItem('token');

      const response = await axios.post(
        `${API_URL}/zoom/start-meeting/${meeting.id}`,
        {},
        {
          headers: { 'x-auth-token': token }
        }
      );

      // Update local state
      setMeetings(meetings.map(m =>
        m.id === meeting.id
          ? { ...m, status: 'started', started_at: new Date().toISOString() }
          : m
      ));

      // Open Zoom meeting
      setSelectedMeeting(meeting);
      setShowZoomMeeting(true);
    } catch (error) {
      console.error('Error starting meeting:', error);
      alert('Failed to start meeting. Please try again.');
    }
  };

  const endMeeting = async (meetingId: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${API_URL}/zoom/end-meeting/${meetingId}`,
        {},
        {
          headers: { 'x-auth-token': token }
        }
      );

      // Update local state
      setMeetings(meetings.map(m =>
        m.id === meetingId
          ? { ...m, status: 'ended', ended_at: new Date().toISOString() }
          : m
      ));
    } catch (error) {
      console.error('Error ending meeting:', error);
    }
  };

  const deleteMeeting = async (meetingId: string) => {
    if (window.confirm('Are you sure you want to delete this meeting? This action cannot be undone.')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(
          `${API_URL}/zoom/delete-meeting/${meetingId}`,
          {
            headers: { 'x-auth-token': token }
          }
        );

        // Remove from local state
        setMeetings(meetings.filter(m => m.id !== meetingId));
      } catch (error) {
        console.error('Error deleting meeting:', error);
      }
    }
  };

  const handleCloseZoomMeeting = () => {
    setShowZoomMeeting(false);
    setSelectedMeeting(null);
  };

  // Recorded Sessions Functions
  const fetchRecordedSessions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_URL}/recorded-sessions`, {
        headers: { 'x-auth-token': token }
      });
      setRecordedSessions(response.data);
    } catch (error) {
      console.error('Error fetching recorded sessions:', error);
    }
  };

  const handleUploadSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');

      if (!selectedVideoFile) {
        alert('Please select a video file');
        return;
      }

      const formData = new FormData();
      formData.append('sessionName', newSession.sessionName);
      formData.append('instructor', newSession.instructor);
      formData.append('video', selectedVideoFile);

      // Add attachments if selected
      if (selectedSessionFiles) {
        for (let i = 0; i < selectedSessionFiles.length; i++) {
          formData.append('attachments', selectedSessionFiles[i]);
        }
      }

      const response = await axios.post(
        `${API_URL}/recorded-sessions/upload`,
        formData,
        {
          headers: {
            'x-auth-token': token,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      setRecordedSessions([...recordedSessions, response.data.session]);
      setNewSession({ sessionName: '', instructor: instructors[0] || '' });
      setSelectedVideoFile(null);
      setSelectedSessionFiles(null);

      // Reset file inputs
      const videoInput = document.getElementById('video-upload') as HTMLInputElement;
      const fileInput = document.getElementById('session-file-upload') as HTMLInputElement;
      if (videoInput) videoInput.value = '';
      if (fileInput) fileInput.value = '';

      alert('Session uploaded successfully!');
    } catch (error: any) {
      console.error('Error uploading session:', error);
      if (error.response?.data?.message) {
        alert(`Upload failed: ${error.response.data.message}`);
      } else {
        alert('Failed to upload session. Please check your file types and try again.');
      }
    }
  };

  const deleteRecordedSession = async (sessionId: string) => {
    if (window.confirm('Are you sure you want to delete this recorded session? This action cannot be undone.')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(
          `${API_URL}/recorded-sessions/${sessionId}`,
          {
            headers: { 'x-auth-token': token }
          }
        );

        setRecordedSessions(recordedSessions.filter(s => s.id !== sessionId));
        alert('Session deleted successfully!');
      } catch (error) {
        console.error('Error deleting session:', error);
        alert('Failed to delete session. Please try again.');
      }
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const allowedVideoTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm', 'video/mkv'];
      const maxSize = 500 * 1024 * 1024; // 500MB

      if (!allowedVideoTypes.includes(file.type)) {
        alert('Please select a valid video file (MP4, AVI, MOV, WMV, FLV, WebM, MKV)');
        e.target.value = '';
        return;
      }

      if (file.size > maxSize) {
        alert('File too large. Maximum size is 500MB.');
        e.target.value = '';
        return;
      }

      setSelectedVideoFile(file);
    }
  };

  const handleSessionFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedSessionFiles(e.target.files);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    delete axios.defaults.headers.common['x-auth-token'];
    navigate('/login');
  };

  return (
    <Container maxWidth="lg">
      <Box my={4}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4" component="h1">
            Admin Dashboard
          </Typography>
          <Button variant="outlined" color="secondary" onClick={handleLogout}>
            Logout
          </Button>
        </Box>

        <Paper elevation={3} sx={{ mb: 3 }}>
          <Tabs value={activeTab} onChange={(e, newValue) => setActiveTab(newValue)} variant="fullWidth">
            <Tab label="Create Meeting" />
            <Tab label="All Meetings" />
            <Tab label="Upload Session" />
            <Tab label="Recorded Sessions" />
          </Tabs>
        </Paper>

        {/* Tab 0: Create Meeting */}
        {activeTab === 0 && (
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
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  select
                  label="Instructor"
                  value={newMeeting.instructor}
                  onChange={(e) => setNewMeeting({ ...newMeeting, instructor: e.target.value })}
                  required
                  SelectProps={{
                    native: true,
                  }}
                >
                  <option value="">Select Instructor</option>
                  {instructors.map((instructor) => (
                    <option key={instructor} value={instructor}>
                      {instructor}
                    </option>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Class Date"
                  type="date"
                  value={newMeeting.class_date}
                  onChange={(e) => setNewMeeting({ ...newMeeting, class_date: e.target.value })}
                  required
                  InputLabelProps={{
                    shrink: true,
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <Box>
                  <Typography variant="subtitle1" gutterBottom>
                    Attach Files (PDF/PPT only)
                  </Typography>
                  <input
                    id="file-upload"
                    type="file"
                    multiple
                    accept=".pdf,.ppt,.pptx"
                    onChange={handleFileChange}
                    style={{ marginBottom: '16px' }}
                  />
                  {selectedFiles && (
                    <Box mt={1}>
                      <Typography variant="body2" color="textSecondary">
                        Selected files: {Array.from(selectedFiles).map(f => f.name).join(', ')}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Grid>
              <Grid item xs={12}>
                <Button type="submit" variant="contained" color="primary">
                  Create Meeting
                </Button>
              </Grid>
            </Grid>
          </form>
          </Paper>
        )}

        {/* Tab 1: All Meetings */}
        {activeTab === 1 && (
          <Paper elevation={3} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              All Meetings
            </Typography>
          <Grid container spacing={3}>
            {meetings.map((meeting) => (
              <Grid item xs={12} sm={6} md={4} key={meeting.id}>
                <Paper
                  elevation={2}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    backgroundColor: meeting.status === 'scheduled' ? '#ffebee' :
                                   meeting.status === 'started' ? '#e8f5e8' :
                                   meeting.status === 'ended' ? '#f3e5f5' : '#fff3e0',
                    border: `2px solid ${
                      meeting.status === 'scheduled' ? '#f48fb1' :
                      meeting.status === 'started' ? '#81c784' :
                      meeting.status === 'ended' ? '#ba68c8' : '#ffb74d'
                    }`
                  }}
                >
                  <Box sx={{ mb: 2 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        backgroundColor: meeting.status === 'scheduled' ? '#e91e63' :
                                       meeting.status === 'started' ? '#4caf50' :
                                       meeting.status === 'ended' ? '#9c27b0' : '#ff9800',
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
                    <strong>Class Date:</strong> {new Date(meeting.class_date).toLocaleDateString()}
                  </Typography>

                  <Typography variant="body2" color="textSecondary" gutterBottom>
                    <strong>Duration:</strong> {meeting.duration} minutes
                  </Typography>

                  <Typography variant="body2" color="textSecondary" gutterBottom>
                    <strong>Instructor:</strong> {meeting.instructor}
                  </Typography>

                  <Typography variant="body2" color="textSecondary" gutterBottom>
                    <strong>Status:</strong> {meeting.status.charAt(0).toUpperCase() + meeting.status.slice(1)}
                  </Typography>

                  <Typography variant="body2" color="textSecondary" gutterBottom>
                    <strong>Created by:</strong> {meeting.created_by}
                  </Typography>

                  {meeting.participants && meeting.participants.length > 0 && (
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Participants:</strong> {meeting.participants.length}
                    </Typography>
                  )}

                  {meeting.attachments && meeting.attachments.length > 0 && (
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      <strong>Attachments:</strong> {meeting.attachments.length} file(s)
                    </Typography>
                  )}

                  <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {meeting.status === 'scheduled' && (
                      <Button
                        variant="contained"
                        color="success"
                        size="small"
                        onClick={() => startMeeting(meeting)}
                        sx={{ backgroundColor: '#4caf50' }}
                      >
                        Start Meeting
                      </Button>
                    )}

                    {meeting.status === 'started' && (
                      <Button
                        variant="contained"
                        color="warning"
                        size="small"
                        onClick={() => endMeeting(meeting.id)}
                        sx={{ backgroundColor: '#ff9800' }}
                      >
                        End Meeting
                      </Button>
                    )}

                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      onClick={() => deleteMeeting(meeting.id)}
                    >
                      Delete
                    </Button>

                    <Button
                      variant="outlined"
                      color="primary"
                      size="small"
                      onClick={() => {
                        navigator.clipboard.writeText(meeting.join_url);
                        alert('Meeting link copied to clipboard!');
                      }}
                    >
                      Copy Link
                    </Button>
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>
          </Paper>
        )}

        {/* Tab 2: Upload Session */}
        {activeTab === 2 && (
          <Paper elevation={3} sx={{ p: 3, mb: 4 }}>
            <Typography variant="h6" gutterBottom>
              Upload Recorded Session
            </Typography>
            <form onSubmit={handleUploadSession}>
              <Grid container spacing={3}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Session Name"
                    value={newSession.sessionName}
                    onChange={(e) => setNewSession({ ...newSession, sessionName: e.target.value })}
                    required
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    select
                    label="Instructor"
                    value={newSession.instructor}
                    onChange={(e) => setNewSession({ ...newSession, instructor: e.target.value })}
                    required
                    SelectProps={{
                      native: true,
                    }}
                  >
                    <option value="">Select Instructor</option>
                    {instructors.map((instructor) => (
                      <option key={instructor} value={instructor}>
                        {instructor}
                      </option>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12}>
                  <Box>
                    <Typography variant="subtitle1" gutterBottom>
                      Upload Video File (Required - Max 500MB)
                    </Typography>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      Supported formats: MP4, AVI, MOV, WMV, FLV, WebM, MKV
                    </Typography>
                    <input
                      id="video-upload"
                      type="file"
                      accept="video/*"
                      onChange={handleVideoFileChange}
                      style={{ marginBottom: '16px' }}
                      required
                    />
                    {selectedVideoFile && (
                      <Box mt={1}>
                        <Typography variant="body2" color="textSecondary">
                          Selected video: {selectedVideoFile.name} ({(selectedVideoFile.size / (1024 * 1024)).toFixed(2)} MB)
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Box>
                    <Typography variant="subtitle1" gutterBottom>
                      Attach Files (PDF/PPT - Optional)
                    </Typography>
                    <input
                      id="session-file-upload"
                      type="file"
                      multiple
                      accept=".pdf,.ppt,.pptx"
                      onChange={handleSessionFileChange}
                      style={{ marginBottom: '16px' }}
                    />
                    {selectedSessionFiles && (
                      <Box mt={1}>
                        <Typography variant="body2" color="textSecondary">
                          Selected files: {Array.from(selectedSessionFiles).map(f => f.name).join(', ')}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  <Button type="submit" variant="contained" color="primary">
                    Upload Session
                  </Button>
                </Grid>
              </Grid>
            </form>
          </Paper>
        )}

        {/* Tab 3: Recorded Sessions */}
        {activeTab === 3 && (
          <Paper elevation={3} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Recorded Sessions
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
                      <Typography variant="body2" color="textSecondary" gutterBottom>
                        <strong>Attachments:</strong> {session.attachments.length} file(s)
                      </Typography>
                    )}

                    <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Button
                        variant="contained"
                        color="primary"
                        size="small"
                        onClick={() => {
                          const token = localStorage.getItem('token');
                          window.open(`${API_URL}/video/${session.videoFile.filename}?token=${token}`, '_blank');
                        }}
                      >
                        Watch Video
                      </Button>

                      <Button
                        variant="outlined"
                        color="error"
                        size="small"
                        onClick={() => deleteRecordedSession(session.id)}
                      >
                        Delete
                      </Button>
                    </Box>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Paper>
        )}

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
