const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const axios = require('axios');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Load environment variables
dotenv.config();

const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter to only allow PDF and PPT files
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF and PowerPoint files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Separate upload configuration for recorded sessions (allows videos + PDF/PPT)
const sessionFileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'video/mp4',
    'video/avi',
    'video/mov',
    'video/wmv',
    'video/flv',
    'video/webm',
    'video/mkv'
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF, PowerPoint, and video files are allowed!'), false);
  }
};

const sessionUpload = multer({
  storage: storage,
  fileFilter: sessionFileFilter,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB limit for videos
  }
});

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Serve uploaded files statically
app.use('/uploads', express.static(uploadsDir));

// In-memory storage
const users = [
  {
    email: 'admin@example.com',
    password: 'AdminPassword2024',
    role: 'admin'
  },
  {
    email: 'user@example.com',
    password: 'UserPassword2024',
    role: 'user'
  }
];

// Available instructors
const instructors = ['Raj', 'Sham', 'Ram'];

// Local recorded sessions storage
const recordedSessions = [
  // Sessions will be added when admin uploads videos
];

// Local meeting storage (persists across sessions)
const localMeetings = [
  // Sample meeting for demonstration
  {
    id: "123456789",
    topic: "Sample Team Meeting",
    duration: 60,
    password: "sample123",
    join_url: "https://zoom.us/j/123456789",
    start_url: "https://zoom.us/s/123456789?zak=sample_start_token",
    created_at: new Date().toISOString(),
    created_by: "admin@example.com",
    instructor: "Raj", // Selected instructor
    class_date: new Date().toISOString().split('T')[0], // Class date in YYYY-MM-DD format
    attachments: [], // Array to store uploaded files
    status: 'scheduled', // 'scheduled', 'started', 'ended', 'missed'
    started_at: null,
    ended_at: null,
    participants: [] // Track who joined
  }
];

// Generate Zoom OAuth Token
const generateZoomToken = async () => {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;

  try {
    const response = await axios.post('https://zoom.us/oauth/token', null, {
      params: {
        grant_type: 'account_credentials',
        account_id: accountId
      },
      auth: {
        username: clientId,
        password: clientSecret
      }
    });

    return response.data.access_token;
  } catch (error) {
    console.error('Error generating Zoom token:', error.response?.data || error.message);
    throw error;
  }
};

// Authentication middleware
const auth = (req, res, next) => {
  try {
    const token = req.header('x-auth-token');
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key');
    if (!decoded || !decoded.role) {
      return res.status(401).json({ message: 'Invalid token structure' });
    }

    req.user = decoded;
    next();
  } catch (err) {
    console.error('Auth error:', err);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

// Login endpoint
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = users.find(u => u.email === email && u.password === password);

    if (user) {
      const token = jwt.sign(
        {
          id: 1,
          email: user.email,
          role: user.role
        },
        process.env.JWT_SECRET || 'your_jwt_secret_key',
        { expiresIn: '1h' }
      );
      res.json({
        token,
        user: {
          email: user.email,
          role: user.role
        }
      });
    } else {
      res.status(401).json({ error: 'Invalid credentials' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get available instructors
app.get('/api/instructors', auth, (req, res) => {
  res.json(instructors);
});

// Test endpoint to verify routes are working
app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working', timestamp: new Date().toISOString() });
});

// Recorded Sessions API endpoints

// Get all recorded sessions (admin only)
app.get('/api/recorded-sessions', auth, (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }
    res.json(recordedSessions);
  } catch (error) {
    console.error('Error fetching recorded sessions:', error);
    res.status(500).json({ message: 'Error fetching recorded sessions' });
  }
});

// Get public recorded sessions (for users)
app.get('/api/public-recorded-sessions', auth, (req, res) => {
  try {
    // Return sessions without sensitive admin info
    const publicSessions = recordedSessions.map(session => ({
      id: session.id,
      sessionName: session.sessionName,
      instructor: session.instructor,
      uploadedAt: session.uploadedAt,
      videoFile: session.videoFile,
      attachments: session.attachments || []
    }));
    res.json(publicSessions);
  } catch (error) {
    console.error('Error fetching public recorded sessions:', error);
    res.status(500).json({ message: 'Error fetching recorded sessions' });
  }
});

// Upload recorded session (admin only)
app.post('/api/recorded-sessions/upload', auth, sessionUpload.fields([
  { name: 'video', maxCount: 1 },
  { name: 'attachments', maxCount: 5 }
]), (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const { sessionName, instructor } = req.body;
    if (!sessionName || !instructor) {
      return res.status(400).json({ message: 'Session name and instructor are required' });
    }

    // Check if video file is uploaded
    if (!req.files || !req.files.video || req.files.video.length === 0) {
      return res.status(400).json({ message: 'Video file is required' });
    }

    const videoFile = req.files.video[0];

    // Process attachments (PDF/PPT)
    const attachments = req.files.attachments ? req.files.attachments.map(file => ({
      originalName: file.originalname,
      filename: file.filename,
      path: file.path,
      size: file.size,
      mimetype: file.mimetype,
      uploadedAt: new Date().toISOString()
    })) : [];

    // Create recorded session object
    const sessionData = {
      id: `rec_${Date.now()}`,
      sessionName,
      instructor,
      uploadedAt: new Date().toISOString(),
      uploadedBy: req.user.email,
      videoFile: {
        originalName: videoFile.originalname,
        filename: videoFile.filename,
        path: videoFile.path,
        size: videoFile.size,
        mimetype: videoFile.mimetype
      },
      attachments
    };

    // Store session
    recordedSessions.push(sessionData);

    res.json({ message: 'Recorded session uploaded successfully', session: sessionData });
  } catch (error) {
    console.error('Error uploading recorded session:', error);
    if (error.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ message: 'File too large. Maximum size is 500MB.' });
    } else if (error.message.includes('Only PDF, PowerPoint, and video files are allowed')) {
      res.status(400).json({ message: 'Invalid file type. Only PDF, PowerPoint, and video files are allowed.' });
    } else {
      res.status(500).json({ message: 'Error uploading recorded session' });
    }
  }
});

// Delete recorded session (admin only)
app.delete('/api/recorded-sessions/:sessionId', auth, (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const sessionId = req.params.sessionId;
    const sessionIndex = recordedSessions.findIndex(s => s.id === sessionId);

    if (sessionIndex === -1) {
      return res.status(404).json({ message: 'Recorded session not found' });
    }

    // Remove session from array
    const deletedSession = recordedSessions.splice(sessionIndex, 1)[0];

    // Delete associated files
    try {
      if (deletedSession.videoFile && fs.existsSync(deletedSession.videoFile.path)) {
        fs.unlinkSync(deletedSession.videoFile.path);
      }
      if (deletedSession.attachments && deletedSession.attachments.length > 0) {
        deletedSession.attachments.forEach(file => {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        });
      }
    } catch (err) {
      console.error('Error deleting files:', err);
    }

    res.json({ message: 'Recorded session deleted successfully' });
  } catch (error) {
    console.error('Error deleting recorded session:', error);
    res.status(500).json({ message: 'Error deleting recorded session' });
  }
});

// Stream video file
app.get('/api/video/:filename', (req, res) => {
  try {
    // Check authentication manually for video streaming
    const token = req.header('x-auth-token') || req.query.token;
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    try {
      jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret_key');
    } catch (err) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    const filename = req.params.filename;

    // Find the session that contains this video
    const session = recordedSessions.find(s => s.videoFile.filename === filename);

    if (!session) {
      return res.status(404).json({ message: 'Video not found' });
    }

    const videoPath = session.videoFile.path;

    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ message: 'Video file not found on disk' });
    }

    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      // Support for video streaming with range requests
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(videoPath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': session.videoFile.mimetype,
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': session.videoFile.mimetype,
      };
      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    console.error('Error streaming video:', error);
    res.status(500).json({ message: 'Error streaming video' });
  }
});

// Zoom API routes
app.get('/api/zoom/meetings', auth, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    // Return local meetings (which include all created meetings)
    // This ensures meetings persist across sessions and are immediately available
    res.json(localMeetings);
  } catch (error) {
    console.error('Error fetching meetings:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Error fetching meetings',
      error: error.response?.data || error.message
    });
  }
});

// Public meetings endpoint for users (read-only)
app.get('/api/zoom/public-meetings', auth, async (req, res) => {
  try {
    // Both admin and user can access this endpoint
    // Format the meetings data (hide sensitive info for users)
    const meetings = localMeetings.map(meeting => ({
      id: meeting.id,
      topic: meeting.topic,
      duration: meeting.duration,
      join_url: meeting.join_url,
      created_at: meeting.created_at,
      created_by: meeting.created_by,
      instructor: meeting.instructor,
      class_date: meeting.class_date,
      status: meeting.status,
      started_at: meeting.started_at,
      ended_at: meeting.ended_at,
      participants: meeting.participants || [],
      attachments: meeting.attachments || [],
      // Don't expose password and start_url to regular users
      ...(req.user.role === 'admin' && {
        password: meeting.password,
        start_url: meeting.start_url
      })
    }));

    res.json(meetings);
  } catch (error) {
    console.error('Error fetching public meetings:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Error fetching meetings',
      error: error.response?.data || error.message
    });
  }
});

app.post('/api/zoom/create-meeting', auth, upload.array('attachments', 5), async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const { topic, duration, password, instructor, class_date } = req.body;
    if (!topic || !duration || !instructor || !class_date) {
      return res.status(400).json({ message: 'Topic, duration, instructor, and class date are required' });
    }

    const token = await generateZoomToken();

    const response = await axios.post(
      'https://api.zoom.us/v2/users/me/meetings',
      {
        topic,
        type: 1, // Instant meeting
        duration,
        password,
        settings: {
          host_video: true,
          participant_video: true,
          join_before_host: true,
          waiting_room: false,
          mute_upon_entry: false,
          auto_recording: 'none'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      }
    );

    // Process uploaded files
    const attachments = req.files ? req.files.map(file => ({
      originalName: file.originalname,
      filename: file.filename,
      path: file.path,
      size: file.size,
      mimetype: file.mimetype,
      uploadedAt: new Date().toISOString()
    })) : [];

    // Create meeting object
    const meetingData = {
      id: response.data.id,
      topic: response.data.topic,
      duration: response.data.duration,
      password: response.data.password,
      join_url: response.data.join_url,
      start_url: response.data.start_url,
      created_at: new Date().toISOString(),
      created_by: req.user.email,
      instructor: instructor,
      class_date: class_date,
      attachments: attachments,
      status: 'scheduled',
      started_at: null,
      ended_at: null,
      participants: []
    };

    // Store meeting locally for persistence
    localMeetings.push(meetingData);

    // Return the meeting details
    res.json(meetingData);
  } catch (error) {
    console.error('Error creating meeting:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Error creating meeting',
      error: error.response?.data || error.message
    });
  }
});

// File download endpoint
app.get('/api/download/:filename', auth, (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(uploadsDir, filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Find the meeting that contains this file
    const meeting = localMeetings.find(m =>
      m.attachments && m.attachments.some(att => att.filename === filename)
    );

    // Find the recorded session that contains this file
    const session = recordedSessions.find(s =>
      s.attachments && s.attachments.some(att => att.filename === filename)
    );

    if (!meeting && !session) {
      return res.status(404).json({ message: 'File not associated with any meeting or session' });
    }

    // Get the original filename for download
    let attachment, originalName;
    if (meeting) {
      attachment = meeting.attachments.find(att => att.filename === filename);
    } else if (session) {
      attachment = session.attachments.find(att => att.filename === filename);
    }
    originalName = attachment ? attachment.originalName : filename;

    // Set appropriate headers for download
    res.setHeader('Content-Disposition', `attachment; filename="${originalName}"`);
    res.setHeader('Content-Type', attachment ? attachment.mimetype : 'application/octet-stream');

    // Send the file
    res.sendFile(filePath);
  } catch (error) {
    console.error('Error downloading file:', error);
    res.status(500).json({ message: 'Error downloading file' });
  }
});

// Start meeting endpoint (marks meeting as started)
app.post('/api/zoom/start-meeting/:meetingId', auth, (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const meetingId = req.params.meetingId;
    console.log('Start meeting request for ID:', meetingId);
    console.log('Available meetings:', localMeetings.map(m => ({ id: m.id, topic: m.topic })));

    const meeting = localMeetings.find(m =>
      m.id === meetingId ||
      m.id.toString() === meetingId ||
      m.id === parseInt(meetingId) ||
      m.id.toString() === meetingId.toString()
    );

    if (!meeting) {
      console.log('Meeting not found with ID:', meetingId);
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Update meeting status
    meeting.status = 'started';
    meeting.started_at = new Date().toISOString();

    console.log('Meeting started successfully:', meeting.id);
    res.json({ message: 'Meeting started successfully', meeting });
  } catch (error) {
    console.error('Error starting meeting:', error);
    res.status(500).json({ message: 'Error starting meeting' });
  }
});

// End meeting endpoint
app.post('/api/zoom/end-meeting/:meetingId', auth, (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const meetingId = req.params.meetingId;
    console.log('End meeting request for ID:', meetingId);

    const meeting = localMeetings.find(m =>
      String(m.id) === String(meetingId) ||
      m.id === meetingId ||
      m.id.toString() === meetingId.toString()
    );

    if (!meeting) {
      console.log('Meeting not found with ID:', meetingId);
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Update meeting status
    meeting.status = 'ended';
    meeting.ended_at = new Date().toISOString();

    console.log('Meeting ended successfully:', meeting.id);
    res.json({ message: 'Meeting ended successfully', meeting });
  } catch (error) {
    console.error('Error ending meeting:', error);
    res.status(500).json({ message: 'Error ending meeting' });
  }
});

// Join meeting endpoint (for users)
app.post('/api/zoom/join-meeting/:meetingId', auth, (req, res) => {
  try {
    const meetingId = req.params.meetingId;
    console.log('Join meeting request for ID:', meetingId);
    console.log('Available meetings:', localMeetings.map(m => ({ id: m.id, topic: m.topic })));

    const meeting = localMeetings.find(m =>
      String(m.id) === String(meetingId) ||
      m.id === meetingId ||
      m.id.toString() === meetingId.toString()
    );

    if (!meeting) {
      console.log('Meeting not found with ID:', meetingId);
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Add user to participants if not already there
    if (!meeting.participants) {
      meeting.participants = [];
    }
    if (!meeting.participants.includes(req.user.email)) {
      meeting.participants.push(req.user.email);
    }

    console.log('User joined meeting successfully:', meeting.id);
    res.json({ message: 'Joined meeting successfully', meeting });
  } catch (error) {
    console.error('Error joining meeting:', error);
    res.status(500).json({ message: 'Error joining meeting' });
  }
});

// Delete meeting endpoint (admin only)
app.delete('/api/zoom/delete-meeting/:meetingId', auth, (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const meetingId = req.params.meetingId;
    console.log('Delete meeting request for ID:', meetingId);

    const meetingIndex = localMeetings.findIndex(m =>
      String(m.id) === String(meetingId) ||
      m.id === meetingId ||
      m.id.toString() === meetingId.toString()
    );

    if (meetingIndex === -1) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Remove meeting from array
    const deletedMeeting = localMeetings.splice(meetingIndex, 1)[0];

    // Delete associated files
    if (deletedMeeting.attachments && deletedMeeting.attachments.length > 0) {
      deletedMeeting.attachments.forEach(file => {
        try {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
        } catch (err) {
          console.error('Error deleting file:', err);
        }
      });
    }

    res.json({ message: 'Meeting deleted successfully' });
  } catch (error) {
    console.error('Error deleting meeting:', error);
    res.status(500).json({ message: 'Error deleting meeting' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File too large. Maximum size is 500MB for videos or 10MB for documents.' });
  }

  if (err.message && err.message.includes('Only PDF, PowerPoint, and video files are allowed')) {
    return res.status(400).json({ message: 'Invalid file type. Only PDF, PowerPoint, and video files are allowed.' });
  }

  if (err.message && err.message.includes('Only PDF and PowerPoint files are allowed')) {
    return res.status(400).json({ message: 'Invalid file type. Only PDF and PowerPoint files are allowed for meeting attachments.' });
  }

  res.status(500).json({ message: 'Something went wrong!' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});