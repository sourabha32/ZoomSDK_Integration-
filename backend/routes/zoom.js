const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const axios = require('axios');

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

// Create meeting (Admin only)
router.post('/create-meeting', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { topic, duration, password } = req.body;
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

// Get meeting details
router.get('/meeting/:meetingId', auth, async (req, res) => {
  try {
    const token = await generateZoomToken();
    const meetingId = req.params.meetingId;
    
    const response = await axios.get(
      `https://api.zoom.us/v2/meetings/${meetingId}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      }
    );

    res.json({
      id: response.data.id,
      topic: response.data.topic,
      duration: response.data.duration,
      password: response.data.password,
      join_url: response.data.join_url,
      start_url: response.data.start_url
    });
  } catch (error) {
    console.error('Error fetching meeting details:', error.response?.data || error.message);
    res.status(500).json({ 
      message: 'Error fetching meeting details',
      error: error.response?.data || error.message
    });
  }
});

// List all meetings (Admin only)
router.get('/meetings', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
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

module.exports = router; 