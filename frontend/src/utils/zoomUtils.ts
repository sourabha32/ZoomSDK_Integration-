/**
 * Utility functions for Zoom SDK integration
 */

/**
 * Check if the Zoom SDK is loaded and available
 * @returns boolean indicating if the Zoom SDK is available
 */
export const isZoomSDKLoaded = (): boolean => {
  return typeof window !== 'undefined' &&
         typeof (window as any).ZoomMtg !== 'undefined';
};

/**
 * Generate a direct URL to join a Zoom meeting via the web client
 * @param meetingNumber The Zoom meeting ID
 * @param password The meeting password
 * @param userName The user's display name
 * @returns URL string for joining the meeting via Zoom web client
 */
export const generateZoomWebClientUrl = (
  meetingNumber: string,
  password: string,
  userName: string
): string => {
  // Encode parameters to handle special characters
  const encodedName = encodeURIComponent(userName);
  const encodedPassword = encodeURIComponent(password);

  // Format: https://zoom.us/wc/{meetingId}/join?pwd={password}&uname={userName}
  return `https://zoom.us/wc/${meetingNumber}/join?pwd=${encodedPassword}&uname=${encodedName}`;
};

/**
 * Check if the browser is compatible with Zoom SDK
 * @returns object with compatibility status and reason
 */
export const checkBrowserCompatibility = (): { compatible: boolean; reason?: string } => {
  // Check if running in a browser environment
  if (typeof window === 'undefined') {
    return { compatible: false, reason: 'Not running in a browser environment' };
  }

  // Check for WebAssembly support (required for Zoom SDK)
  if (typeof WebAssembly === 'undefined') {
    return { compatible: false, reason: 'WebAssembly is not supported in this browser' };
  }

  // Check for secure context (HTTPS)
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
    return { compatible: false, reason: 'Zoom SDK requires HTTPS (except on localhost)' };
  }

  // Check for browser support
  const userAgent = navigator.userAgent.toLowerCase();

  // Check for Internet Explorer
  if (userAgent.indexOf('msie') !== -1 || userAgent.indexOf('trident') !== -1) {
    return { compatible: false, reason: 'Internet Explorer is not supported' };
  }

  return { compatible: true };
};

/**
 * Check network connectivity
 * @returns boolean indicating if the device is online
 */
export const isOnline = (): boolean => {
  return typeof navigator !== 'undefined' && navigator.onLine;
};

/**
 * Reload the Zoom SDK
 */
export const reloadZoomSDK = (): void => {
  // Force reload the page to reload the SDK
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
};

/**
 * Get detailed error message from Zoom error object
 * @param error The error object from Zoom SDK
 * @returns A formatted error message
 */
export const getZoomErrorMessage = (error: any): string => {
  if (!error) return 'Unknown error';

  if (typeof error === 'string') return error;

  if (error.reason) return `Error: ${error.reason}`;

  if (error.message) return `Error: ${error.message}`;

  if (error.errorCode) return `Error code: ${error.errorCode}`;

  if (error.toString && typeof error.toString === 'function') {
    return `Error: ${error.toString()}`;
  }

  return 'Unknown Zoom SDK error';
};

/**
 * Generate a signature for joining a Zoom meeting
 * Note: In a production app, this should be done on the server side for security
 *
 * @param meetingNumber The Zoom meeting ID
 * @param apiKey Your Zoom API key
 * @returns Promise that resolves to a signature string
 */
export const generateSignature = async (meetingNumber: string, apiKey: string): Promise<string> => {
  try {
    // In a real app, you would make an API call to your backend
    // The backend would generate the signature using the API secret
    const response = await fetch('/api/zoom/signature', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        meetingNumber,
        role: 0, // 0 for attendee, 1 for host
      }),
    });

    const data = await response.json();
    return data.signature;
  } catch (error) {
    console.error('Error generating signature:', error);
    throw new Error('Failed to generate meeting signature');
  }
};

/**
 * Check if the browser has the necessary permissions for video/audio
 * @returns Promise that resolves to a boolean indicating if permissions are granted
 */
export const checkMediaPermissions = async (): Promise<boolean> => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    // Stop the stream immediately after getting it
    stream.getTracks().forEach(track => track.stop());
    return true;
  } catch (error) {
    console.error('Media permissions error:', error);
    return false;
  }
};
