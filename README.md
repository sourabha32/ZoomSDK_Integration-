# Zoom Meeting Management System

A web application for managing Zoom meetings with an admin dashboard interface.

## Setup Instructions

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
   - Rename `.env.example` to `.env`
   - Update the following variables in `.env`:
     - `ZOOM_API_KEY`: Your Zoom API Key
     - `ZOOM_API_SECRET`: Your Zoom API Secret
     - `JWT_SECRET`: A secure secret key for JWT token generation

4. Start the backend server:
```bash
npm start
```

The server will run on port 5000 by default.

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the frontend development server:
```bash
npm start
```

The application will be available at `http://localhost:3000`.

## Features

- Admin dashboard for managing Zoom meetings
- Create new meetings with custom topics, duration, and passwords
- View list of scheduled meetings
- Start meetings directly from the dashboard
- Secure authentication using JWT

## API Endpoints

### Authentication
- `POST /api/login`: Login endpoint that returns a JWT token

### Zoom Meetings
- `GET /api/zoom/meetings`: Fetch all scheduled meetings
- `POST /api/zoom/create-meeting`: Create a new Zoom meeting

## Environment Variables

```env
# Zoom API Credentials
ZOOM_API_KEY=your_zoom_api_key
ZOOM_API_SECRET=your_zoom_api_secret

# JWT Secret for Authentication
JWT_SECRET=your_jwt_secret_key
```

## Security Notes

- Never commit your `.env` file to version control
- Keep your Zoom API credentials and JWT secret secure
- Always use HTTPS in production
- Implement proper authentication and authorization mechanisms

## Technologies Used

- Frontend:
  - React
  - Material-UI
  - Axios
  - TypeScript

- Backend:
  - Node.js
  - Express
  - JWT Authentication
  - Zoom API Integration 