import React from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';

interface ZoomLoadingProps {
  message?: string;
}

/**
 * A loading component for Zoom SDK initialization
 */
const ZoomLoading: React.FC<ZoomLoadingProps> = ({ 
  message = 'Loading Zoom meeting...' 
}) => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        width: '100%',
        gap: 2,
        p: 3
      }}
    >
      <CircularProgress size={60} thickness={4} />
      <Typography variant="h6" align="center">
        {message}
      </Typography>
      <Typography variant="body2" align="center" color="text.secondary">
        This may take a few moments. Please wait...
      </Typography>
    </Box>
  );
};

export default ZoomLoading;
