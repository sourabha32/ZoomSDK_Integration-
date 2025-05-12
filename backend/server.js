const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const axios = require('axios');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// In-memory storage
const users = [
  {
    email: 'admin@example.com',
    password: 'password',
    role: 'admin'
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

// Zoom API routes
app.get('/api/zoom/meetings', auth, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const token = await generateZoomToken();
    const response = await axios.get('https://api.zoom.us/v2/users/me/meetings', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    // Format the meetings data
    const meetings = response.data.meetings.map(meeting => ({
      id: meeting.id,
      topic: meeting.topic,
      duration: meeting.duration,
      password: meeting.password,
      join_url: meeting.join_url,
      start_url: meeting.start_url
    }));

    res.json(meetings);
  } catch (error) {
    console.error('Error fetching meetings:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Error fetching meetings',
      error: error.response?.data || error.message
    });
  }
});

app.post('/api/zoom/create-meeting', auth, async (req, res) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin role required.' });
    }

    const { topic, duration, password } = req.body;
    if (!topic || !duration) {
      return res.status(400).json({ message: 'Topic and duration are required' });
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

    // Return the meeting details including the join URL
    res.json({
      id: response.data.id,
      topic: response.data.topic,
      duration: response.data.duration,
      password: response.data.password,
      join_url: response.data.join_url,
      start_url: response.data.start_url
    });
  } catch (error) {
    console.error('Error creating meeting:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Error creating meeting',
      error: error.response?.data || error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something broke!' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
}); 