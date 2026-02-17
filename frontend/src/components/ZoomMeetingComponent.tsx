import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Button, Alert, Divider } from '@mui/material';
import './ZoomMeeting.css';
import {
  isOnline,
  getZoomErrorMessage,
  generateZoomWebClientUrl,
  checkMediaPermissions
} from '../utils/zoomUtils';
import ZoomLoading from './ZoomLoading';

declare global {
  interface Window {
    ZoomMtgEmbedded: any; // Component View SDK
    ZOOM_SDK_AVAILABLE: boolean;
    dispatchEvent(event: Event): boolean;
    addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
  }
}

interface ZoomMeetingComponentProps {
  meetingNumber: string;
  userName: string;
  passWord?: string;
  apiKey: string;
  leaveUrl: string;
}

// Custom event types
interface SDKErrorEvent extends Event {
  detail?: {
    reason?: string;
    attempts?: number;
  };
}

const ZoomMeetingComponent: React.FC<ZoomMeetingComponentProps> = ({
  meetingNumber,
  userName,
  passWord = '',
  apiKey,
  leaveUrl
}) => {
  const zoomContainerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [sdkStatus, setSDKStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [useFallback, setUseFallback] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [client, setClient] = useState<any>(null);

  // Get direct Zoom URL for fallback
  const getDirectZoomUrl = () => {
    return generateZoomWebClientUrl(meetingNumber, userName, passWord);
  };

  useEffect(() => {
    // Helper functions
    const checkZoomSDK = (): boolean => {
      if (typeof window.ZoomMtgEmbedded === 'undefined') {
        console.error('ZoomMtgEmbedded is undefined in checkZoomSDK');
        setError('Zoom SDK is not available. Using fallback method to join the meeting.');
        setIsLoading(false);
        setUseFallback(true);
        return false;
      }
      return true;
    };

    const joinMeeting = async () => {
      try {
        console.log('Joining meeting with Component View...');
        if (!checkZoomSDK() || !client) return;

        // Add additional logging for debugging
        console.log('Meeting parameters:', {
          meetingNumber,
          userName,
          apiKey: apiKey ? 'API key provided' : 'API key missing',
          passwordProvided: !!passWord
        });

        try {
          // Join the meeting using the Component View approach
          await client.join({
            sdkKey: apiKey,
            meetingNumber: meetingNumber,
            password: passWord,
            userName: userName,
            success: () => {
              console.log('Joined meeting successfully');
              
              // Sometimes the UI needs a moment to render properly
              setTimeout(() => {
                setIsLoading(false);
                console.log('Meeting joined and UI should be visible now');
              }, 1000);
            },
            error: (error: any) => {
              console.error('Failed to join meeting:', error);
              setError('Failed to join Zoom meeting');
              setErrorDetails(getZoomErrorMessage(error));
              setIsLoading(false);
              
              // If joining fails, try the fallback
              setUseFallback(true);
            }
          });
        } catch (error) {
          console.error('Error in join operation:', error);
          setError('Failed to join Zoom meeting');
          setErrorDetails(getZoomErrorMessage(error));
          setIsLoading(false);
          setUseFallback(true);
        }
      } catch (error: any) {
        console.error('Error joining meeting:', error);
        setError('Failed to join Zoom meeting');
        setErrorDetails(getZoomErrorMessage(error));
        setIsLoading(false);
        setUseFallback(true);
      }
    };

    const initZoom = async () => {
      try {
        console.log('Initializing Zoom Component View...');
        if (!checkZoomSDK()) return;
        
        // Get the meeting container element
        const meetingSDKElement = document.getElementById('meetingSDKElement');
        if (!meetingSDKElement) {
          console.error('Meeting SDK element not found');
          setError('Failed to find meeting container element');
          setIsLoading(false);
          return;
        }
        
        // Create a Zoom client using the Component View approach
        const zoomClient = window.ZoomMtgEmbedded.createClient();
        setClient(zoomClient);
        
        // Initialize the client with the container
        try {
          await zoomClient.init({
            debug: true, // Enable debug logs
            zoomAppRoot: meetingSDKElement,
            language: 'en-US',
            customize: {
              meetingInfo: ['topic', 'host', 'mn', 'pwd', 'telPwd', 'invite', 'participant', 'dc', 'enctype'],
              toolbar: {
                buttons: [
                  {
                    text: 'Leave',
                    className: 'leave-btn',
                    onClick: () => {
                      zoomClient.leaveMeeting();
                      window.location.href = leaveUrl;
                    }
                  }
                ]
              }
            }
          });
          
          console.log('Zoom Component View initialized successfully');
          joinMeeting();
        } catch (error) {
          console.error('Failed to initialize Zoom client:', error);
          setError('Failed to initialize Zoom meeting');
          setErrorDetails(getZoomErrorMessage(error));
          setIsLoading(false);
          setUseFallback(true);
        }
      } catch (error: any) {
        console.error('Error initializing Zoom:', error);
        setError('Failed to initialize Zoom meeting');
        setErrorDetails(getZoomErrorMessage(error));
        setIsLoading(false);
        setUseFallback(true);
      }
    };

    // Event handlers
    const handleSDKLoadError = (event: Event) => {
      const errorEvent = event as SDKErrorEvent;
      const reason = errorEvent.detail?.reason || 'Unknown error';
      const attempts = errorEvent.detail?.attempts || 0;

      console.error(`Zoom SDK failed to load. Reason: ${reason}, Attempts: ${attempts}`);
      setError(`Zoom SDK failed to load. Using fallback method to join the meeting.`);
      setErrorDetails(`Error details: ${reason} after ${attempts} attempts`);
      setIsLoading(false);
      setSDKStatus('error');
      setUseFallback(true);
    };

    const handleSDKLoaded = () => {
      console.log('Zoom SDK loaded event received');
      setSDKStatus('loaded');
      initZoom();
    };

    // Main logic starts here
    // Check browser compatibility and network connectivity
    if (!isOnline()) {
      setError('No internet connection detected');
      setErrorDetails('Please check your network connection and try again');
      setIsLoading(false);
      setSDKStatus('error');
      return;
    }

    // Check for camera and microphone permissions
    checkMediaPermissions().catch(error => {
      console.error('Error checking media permissions:', error);
    });

    // Set up event listeners
    window.addEventListener('zoomSDKLoadError', handleSDKLoadError);
    window.addEventListener('zoomSDKLoaded', handleSDKLoaded);

    // Set a timeout to detect if SDK loading is taking too long
    const loadingTimeoutId = setTimeout(() => {
      if (sdkStatus === 'loading') {
        console.warn('Zoom SDK loading timeout - switching to fallback mode');
        setError('Zoom SDK loading timeout');
        setErrorDetails('The Zoom SDK is taking too long to load. Using fallback method to join the meeting.');
        setIsLoading(false);
        setSDKStatus('error');
        setUseFallback(true);
      }
    }, 20000); // 20 seconds timeout

    // If SDK is already loaded, initialize Zoom
    if (window.ZOOM_SDK_AVAILABLE === true) {
      console.log('Zoom SDK already available, initializing...');
      setSDKStatus('loaded');
      initZoom();
    }

    // Cleanup function
    return () => {
      window.removeEventListener('zoomSDKLoadError', handleSDKLoadError);
      window.removeEventListener('zoomSDKLoaded', handleSDKLoaded);
      clearTimeout(loadingTimeoutId);
      
      // Leave the meeting if client exists
      if (client) {
        try {
          client.leaveMeeting();
        } catch (error) {
          console.error('Error leaving meeting:', error);
        }
      }
    };
  }, [meetingNumber, userName, passWord, apiKey, leaveUrl, retryCount, client]);

  const handleRetry = () => {
    setError(null);
    setErrorDetails(null);
    setIsLoading(true);
    setSDKStatus('loading');
    setUseFallback(false);
    setRetryCount(prev => prev + 1);
  };

  // If we should use fallback mode, redirect to Zoom web client
  if (useFallback) {
    const directZoomUrl = getDirectZoomUrl();
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Alert severity="info" sx={{ mb: 2 }}>
          <Typography variant="h6">Redirecting to Zoom Web Client</Typography>
          <Typography variant="body2">
            We're redirecting you to the Zoom web client to join this meeting.
          </Typography>
        </Alert>
        <Button 
          variant="contained" 
          color="primary" 
          href={directZoomUrl} 
          target="_blank"
        >
          Join Meeting in Zoom Web Client
        </Button>
        <Divider sx={{ my: 2 }} />
        <Button variant="outlined" onClick={handleRetry}>Try Again</Button>
      </Box>
    );
  }

  // Show error with retry option
  if (error && !useFallback) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          <Typography variant="h6">{error}</Typography>
          {errorDetails && <Typography variant="body2">{errorDetails}</Typography>}
        </Alert>
        <Button variant="contained" onClick={handleRetry}>Retry</Button>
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
        display: 'block',
        overflow: 'hidden'
      }}
    >
      {isLoading && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1001,
            backgroundColor: 'rgba(255, 255, 255, 0.9)'
          }}
        >
          <ZoomLoading
            message={
              sdkStatus === 'loading'
                ? 'Loading Zoom SDK...'
                : 'Initializing your meeting...'
            }
          />
        </Box>
      )}
      
      {/* This div is where Zoom will mount its UI */}
      <div id="meetingSDKElement" style={{ width: '100%', height: '100%' }}></div>
    </Box>
  );
};

export default ZoomMeetingComponent;
