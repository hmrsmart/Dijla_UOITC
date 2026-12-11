import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.js';
import { LocalizationProvider } from './contexts/LocalizationContext.js';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './contexts/AuthContext.js';
import { NotificationProvider } from './contexts/NotificationContext.js';
import { WebSocketProvider } from './contexts/WebSocketContext.js';
import { initDB } from './utils/db.js';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      console.log('ServiceWorker registration successful with scope: ', registration.scope);
    }, err => {
      console.log('ServiceWorker registration failed: ', err);
    });
  });
}

// Initialize the offline database
initDB().then(success => {
  if (success) {
    console.log('Offline database initialized successfully.');
  } else {
    console.error('Failed to initialize offline database.');
  }
});


const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// IMPORTANT: Replace with your actual Google Client ID
const GOOGLE_CLIENT_ID = '457466675762-7gqj5r1d1hg8akud40bcknh2fq1451ee.apps.googleusercontent.com';
const isGoogleAuthAvailable = GOOGLE_CLIENT_ID && !GOOGLE_CLIENT_ID.startsWith('YOUR_GOOGLE_CLIENT_ID');

const root = ReactDOM.createRoot(rootElement);
root.render(
  React.createElement(React.StrictMode, null,
    React.createElement(GoogleOAuthProvider, { clientId: GOOGLE_CLIENT_ID },
      React.createElement(LocalizationProvider, null,
        React.createElement(NotificationProvider, null,
          React.createElement(AuthProvider, { isGoogleAuthAvailable: isGoogleAuthAvailable },
            React.createElement(WebSocketProvider, null,
              React.createElement(App, null)
            )
          )
        )
      )
    )
  )
);