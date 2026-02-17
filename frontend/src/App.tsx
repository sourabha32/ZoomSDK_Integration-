import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import CssBaseline from '@mui/material/CssBaseline';
import Login from './components/Login';
import AdminDashboard from './components/AdminDashboard';
import UserDashboard from './components/UserDashboard';
import PrivateRoute from './components/PrivateRoute';
import ZoomMeetingComponent from './components/ZoomMeetingComponent';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#2D8CFF',
    },
    secondary: {
      main: '#11cb5f',
    },
  },
});

const App: React.FC = () => {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/admin"
            element={
              <PrivateRoute role="admin">
                <AdminDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/user"
            element={
              <PrivateRoute role="user">
                <UserDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/meeting/:meetingId"
            element={
              <ZoomMeetingComponent
                meetingNumber="12345678901"
                userName="Test User"
                passWord="password123"
                apiKey="YOUR_ZOOM_SDK_KEY"
                leaveUrl="/user"
              />
            }
          />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
};

export default App;