import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Button, Alert, Link, Divider } from '@mui/material';
import './ZoomMeeting.css';
import {
  isZoomSDKLoaded,
  checkBrowserCompatibility,
  isOnline,
  getZoomErrorMessage,
  generateZoomWebClientUrl,
  checkMediaPermissions
} from '../utils/zoomUtils';
import ZoomLoading from './ZoomLoading';

declare global {
  interface Window {
    ZoomMtg: any;
    ZoomMtgEmbedded: any; // Add the Component View SDK
    ZOOM_SDK_AVAILABLE: boolean;
    dispatchEvent(event: Event): boolean;
    addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
  }
}

interface ZoomMeetingProps {
  meetingNumber: string;
  userName: string;
  passWord: string;
  apiKey: string;
  leaveUrl: string;
}

interface SDKErrorEvent extends Event {
  detail?: {
    reason: string;
    attempts: number;
  };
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
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [sdkStatus, setSDKStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [useFallback, setUseFallback] = useState(false);

  // Generate direct Zoom meeting URL for fallback
  const getDirectZoomUrl = () => {
    return generateZoomWebClientUrl(meetingNumber, passWord, userName);
  };

  useEffect(() => {
    // Helper functions
    const checkZoomSDK = () => {
      if (!isZoomSDKLoaded()) {
        console.error('ZoomMtg is undefined in checkZoomSDK');
        setError('Zoom SDK is not available. Using fallback method to join the meeting.');
        setIsLoading(false);
        setUseFallback(true);
        return false;
      }
      return true;
    };

    const joinMeeting = async () => {
      try {
        console.log('Joining meeting...');
        if (!checkZoomSDK()) return;

        // Add additional logging for debugging
        console.log('Meeting parameters:', {
          meetingNumber,
          userName,
          apiKey: apiKey ? 'API key provided' : 'API key missing',
          passwordProvided: !!passWord
        });

        // Generate a signature for the meeting (if your backend provides this)
        // This is a common requirement for secure Zoom meetings
        // const signature = await generateSignature(meetingNumber, apiKey);

        // Check if the container is ready
        if (!zoomContainerRef.current) {
          console.error('Zoom container ref is not available');
          setError('Failed to initialize meeting container');
          setIsLoading(false);
          return;
        }

        // Make sure the container is visible and has dimensions
        const container = zoomContainerRef.current;
        container.style.display = 'block';
        container.style.width = '100%';
        container.style.height = '100vh';

        // Force a reflow to ensure the container is properly sized
        void container.offsetWidth;

        console.log('Container dimensions:', {
          width: container.offsetWidth,
          height: container.offsetHeight,
          display: window.getComputedStyle(container).display
        });

        // Join with additional options to help with black screen issues
        await window.ZoomMtg.join({
          meetingNumber: meetingNumber,
          userName: userName,
          passWord: passWord,
          apiKey: apiKey,
          // signature: signature, // Uncomment if you're using signatures

          // Additional options that can help with black screen
          success: (success: any) => {
            console.log('Join meeting success:', success);

            // Sometimes the UI needs a moment to render properly
            setTimeout(() => {
              setIsLoading(false);

              // Force a resize event to help with rendering
              window.dispatchEvent(new Event('resize'));

              console.log('Meeting joined and UI should be visible now');
            }, 1000);
          },
          error: (error: any) => {
            console.error('Join meeting error:', error);
            setError('Failed to join Zoom meeting');
            setErrorDetails(getZoomErrorMessage(error));
            setIsLoading(false);

            // If joining fails, try the fallback
            if (error && (error.errorCode === 3000 || error.errorCode === 3001)) {
              console.log('Meeting join error suggests using fallback');
              setUseFallback(true);
            }
          }
        });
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
        console.log('Initializing Zoom...');
        if (!checkZoomSDK()) return;

        // Set debug mode to help troubleshoot issues
        window.ZoomMtg.setZoomJSLib('https://source.zoom.us/2.9.5/lib', '/av');

        // Ensure WebAssembly is properly loaded
        window.ZoomMtg.preLoadWasm();
        window.ZoomMtg.prepareWebSDK();

        // Optional: Enable console debug logs
        window.ZoomMtg.i18n.load('en-US');
        window.ZoomMtg.i18n.reload('en-US');

        // Get the meeting container element
        const meetingSDKElement = document.getElementById('meetingSDKElement');
        if (!meetingSDKElement) {
          console.error('Meeting SDK element not found');
          setError('Failed to find meeting container element');
          setIsLoading(false);
          return;
        }

        // Initialize Zoom Meeting with improved error handling and additional options
        await window.ZoomMtg.init({
          leaveUrl: leaveUrl,
          disableCORP: false, // Disable CORP for better compatibility
          isSupportAV: true, // Explicitly enable audio/video support
          isSupportChat: true,
          isSupportQA: true,
          isSupportPolling: true,
          isSupportBreakout: true,
          isSupportCC: true,
          screenShare: true,
          videoDrag: true, // Allow video dragging
          sharingMode: 'both', // Allow both application and desktop sharing
          videoHeader: true, // Show video header
          isLockBottom: true, // Lock bottom bar
          isSupportNonverbal: true, // Support nonverbal feedback
          isShowJoiningErrorDialog: true, // Show error dialog if joining fails
          disableInvite: false, // Allow inviting others
          disableCallOut: false, // Allow call out
          showMeetingHeader: true, // Show meeting header
          disableVoIP: false, // Enable VoIP
          disableReport: false, // Allow reporting
          meetingInfo: [
            'topic',
            'host',
            'mn',
            'pwd',
            'telPwd',
            'invite',
            'participant',
            'dc',
            'enctype',
          ],
          disablePreview: false, // Enable preview
          audioPanelAlwaysOpen: true, // Keep audio panel open
          showPureSharingContent: false, // Show pure sharing content
          inviteUrlFormat: '{0}',
          renderTarget: meetingSDKElement, // Specify the render target
          success: (success: any) => {
            console.log('Zoom init success:', success);
            joinMeeting();
          },
          error: (error: any) => {
            console.error('Zoom init error:', error);
            setError('Failed to initialize Zoom meeting');
            setErrorDetails(getZoomErrorMessage(error));
            setIsLoading(false);
          }
        });
      } catch (error: any) {
        console.error('Error initializing Zoom:', error);
        setError('Failed to initialize Zoom meeting');
        setErrorDetails(getZoomErrorMessage(error));
        setIsLoading(false);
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
      if (zoomContainerRef.current) {
        initZoom();
      }
    };

    // Main logic starts here

    // Check if we should use fallback mode immediately
    if (window.ZOOM_SDK_AVAILABLE === false && retryCount > 0) {
      console.log('Using fallback mode immediately due to previous SDK load failure');
      setUseFallback(true);
      setIsLoading(false);
      return;
    }

    // Check browser compatibility first
    const { compatible, reason } = checkBrowserCompatibility();
    if (!compatible) {
      console.warn('Browser compatibility issue:', reason);
      setError('Your browser may not be compatible with Zoom SDK');
      setErrorDetails(reason || 'Unknown compatibility issue');
      setIsLoading(false);
      setSDKStatus('error');
      setUseFallback(true);
      return;
    }

    // Check network connectivity
    if (!isOnline()) {
      setError('No internet connection detected');
      setErrorDetails('Please check your network connection and try again');
      setIsLoading(false);
      setSDKStatus('error');
      return;
    }

    // Check for camera and microphone permissions
    checkMediaPermissions().then(hasPermissions => {
      if (!hasPermissions) {
        console.warn('Camera or microphone permissions not granted');
        setError('Camera or microphone access is required');
        setErrorDetails('Please allow camera and microphone access in your browser settings to join the meeting');
        setIsLoading(false);
        setSDKStatus('error');
      }
    }).catch(error => {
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
      if (zoomContainerRef.current) {
        initZoom();
      }
    }

    // Only initialize if SDK is already loaded
    if (sdkStatus === 'loaded' && zoomContainerRef.current) {
      initZoom();
    }

    // Cleanup function
    return () => {
      window.removeEventListener('zoomSDKLoadError', handleSDKLoadError);
      window.removeEventListener('zoomSDKLoaded', handleSDKLoaded);
      clearTimeout(loadingTimeoutId);
    };
  }, [meetingNumber, userName, passWord, apiKey, leaveUrl, retryCount, sdkStatus]);

  const handleRetry = () => {
    setError(null);
    setErrorDetails(null);
    setIsLoading(true);
    setSDKStatus('loading');
    setUseFallback(false);

    // Check if we need to reload the page
    if (window.ZOOM_SDK_AVAILABLE === false) {
      // Force reload the page to reload the SDK
      window.location.reload();
    }

    // Increment retry count to trigger useEffect
    setRetryCount(prev => prev + 1);
  };

  // Function to directly join via Zoom web client
  const handleJoinWithFallback = () => {
    setUseFallback(true);
  };

  // If we should use fallback mode, redirect to Zoom web client
  if (useFallback) {
    const directZoomUrl = getDirectZoomUrl();

    return (
      <Box
        sx={{
          width: '100%',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#fff',
          gap: 2,
          p: 3
        }}
      >
        <Alert severity="info" sx={{ width: '100%', maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            Redirecting to Zoom Web Client
          </Typography>
          <Typography variant="body2">
            The Zoom SDK could not be loaded in this browser. You will be redirected to the Zoom web client to join the meeting.
          </Typography>
          {errorDetails && (
            <Typography variant="body2" sx={{ mt: 1, fontFamily: 'monospace', fontSize: '0.8rem', color: 'text.secondary' }}>
              Technical details: {errorDetails}
            </Typography>
          )}
        </Alert>

        <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <Button
            variant="contained"
            color="primary"
            href={directZoomUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="large"
          >
            Join Meeting in Zoom Web Client
          </Button>

          <Typography variant="body2" color="text.secondary">
            If you are not automatically redirected, click the button above.
          </Typography>

          <Divider sx={{ width: '100%', my: 2 }} />

          <Button
            variant="outlined"
            color="primary"
            onClick={handleRetry}
            disabled={isLoading}
          >
            Try Again with SDK
          </Button>
        </Box>

        {/* Auto-redirect after 3 seconds */}
        <iframe
          src={directZoomUrl}
          style={{ display: 'none' }}
          title="Zoom redirect"
        />
      </Box>
    );
  }

  // Show error with retry option
  if (error && !useFallback) {
    return (
      <Box
        sx={{
          width: '100%',
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#fff',
          gap: 2,
          p: 3
        }}
      >
        <Alert severity="error" sx={{ width: '100%', maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            {error}
          </Typography>
          {errorDetails && (
            <Typography variant="body2" sx={{ mt: 1, fontFamily: 'monospace' }}>
              {errorDetails}
            </Typography>
          )}
        </Alert>

        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" gutterBottom align="center">
            Troubleshooting tips:
          </Typography>
          <ul>
            <li>Check your internet connection</li>
            <li>Make sure your browser allows third-party cookies</li>
            <li>Try using a different browser (Chrome or Firefox recommended)</li>
            <li>Disable any browser extensions that might block scripts</li>
          </ul>
        </Box>

        <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
          <Button
            variant="contained"
            color="primary"
            onClick={handleRetry}
            disabled={isLoading}
          >
            {isLoading ? 'Retrying...' : 'Retry'}
          </Button>

          <Button
            variant="outlined"
            color="primary"
            onClick={handleJoinWithFallback}
          >
            Join with Zoom Web Client
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      ref={zoomContainerRef}
      id="zmmtg-root" // Important: This ID is used by Zoom SDK
      sx={{
        width: '100%',
        height: '100vh',
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 1000,
        backgroundColor: '#fff',
        display: 'block', // Changed from flex to block for better Zoom SDK compatibility
        overflow: 'hidden', // Prevent scrollbars
        '& .meeting-client': {
          width: '100%',
          height: '100%'
        },
        '& .meeting-client__inner': {
          width: '100%',
          height: '100%'
        }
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

export default ZoomMeeting;