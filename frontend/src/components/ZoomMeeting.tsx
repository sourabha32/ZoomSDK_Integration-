import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';

declare global {
  interface Window {
    ZoomMtg: any;
  }
}

interface ZoomMeetingProps {
  meetingNumber: string;
  userName: string;
  passWord: string;
  apiKey: string;
  leaveUrl: string;
}

const ZoomMeeting: React.FC<ZoomMeetingProps> = ({
  meetingNumber,
  userName,
  passWord,
  apiKey,
  leaveUrl
}) => {
  const zoomContainerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkZoomSDK = () => {
      if (typeof window.ZoomMtg === 'undefined') {
        setError('Zoom SDK failed to load. Please refresh the page.');
        setIsLoading(false);
        return false;
      }
      return true;
    };

    const initZoom = async () => {
      try {
        if (!checkZoomSDK()) return;

        // Initialize Zoom Meeting
        await window.ZoomMtg.init({
          leaveUrl: leaveUrl,
          success: (success: any) => {
            console.log('Zoom init success:', success);
            joinMeeting();
          },
          error: (error: any) => {
            console.error('Zoom init error:', error);
            setError('Failed to initialize Zoom meeting');
            setIsLoading(false);
          }
        });
      } catch (error) {
        console.error('Error initializing Zoom:', error);
        setError('Failed to initialize Zoom meeting');
        setIsLoading(false);
      }
    };

    const joinMeeting = async () => {
      try {
        if (!checkZoomSDK()) return;

        await window.ZoomMtg.join({
          meetingNumber: meetingNumber,
          userName: userName,
          passWord: passWord,
          apiKey: apiKey,
          success: (success: any) => {
            console.log('Join meeting success:', success);
            setIsLoading(false);
          },
          error: (error: any) => {
            console.error('Join meeting error:', error);
            setError('Failed to join Zoom meeting');
            setIsLoading(false);
          }
        });
      } catch (error) {
        console.error('Error joining meeting:', error);
        setError('Failed to join Zoom meeting');
        setIsLoading(false);
      }
    };

    if (zoomContainerRef.current) {
      initZoom();
    }
  }, [meetingNumber, userName, passWord, apiKey, leaveUrl]);

  if (error) {
    return (
      <Box
        sx={{
          width: '100%',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#fff'
        }}
      >
        <Typography color="error">{error}</Typography>
      </Box>
    );
  }

  return (
    <Box
      ref={zoomContainerRef}
      sx={{
        width: '100%',
        height: '100vh',
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 1000,
        backgroundColor: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      {isLoading && <CircularProgress />}
    </Box>
  );
};

export default ZoomMeeting; 