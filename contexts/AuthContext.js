import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import { useLocalization } from './LocalizationContext.js';
import { useNotification } from './NotificationContext.js';
import { subscribeUserToPush } from '../utils/pushNotifications.js';

const AuthContext = createContext(undefined);

const AUTH_TOKEN_KEY = 'google-auth-token';
const AUTH_PROFILE_KEY = 'google-auth-profile';


export const AuthProvider = ({ children, isGoogleAuthAvailable }) => {
  const { t } = useLocalization();
  const { showNotification } = useNotification();
  
  const [tokenResponse, setTokenResponse] = useState(() => {
    try {
      const item = window.localStorage.getItem(AUTH_TOKEN_KEY);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error("Error parsing token from localStorage", error);
      return null;
    }
  });

  const [profile, setProfile] = useState(() => {
    try {
      const item = window.localStorage.getItem(AUTH_PROFILE_KEY);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error("Error parsing profile from localStorage", error);
      return null;
    }
  });

  const logout = useCallback(() => {
    setTokenResponse(null);
    setProfile(null);
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(AUTH_PROFILE_KEY);
  }, []);

  const handleLoginSuccess = useCallback(async (codeResponse) => {
    try {
        const res = await fetch('/api/auth/google/callback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: codeResponse.code }),
        });

        if (!res.ok) {
            let errorMsg = `Server responded with ${res.status}`;
            try {
                const errorBody = await res.json();
                errorMsg = errorBody.error || errorMsg;
                if (errorBody.details) {
                    errorMsg += `: ${errorBody.details.error_description || JSON.stringify(errorBody.details)}`;
                }
            } catch(e) { /* ignore parse error */ }
            throw new Error(errorMsg);
        }
        
        const tokens = await res.json();
        window.localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify(tokens));
        setTokenResponse(tokens);
    } catch (error) {
        console.error('Authentication error:', error);
        showNotification(t('auth_failed'), 'error');
        logout();
    }
  }, [logout, showNotification, t]);

  const googleLogin = useGoogleLogin({
    onSuccess: handleLoginSuccess,
    onError: (error) => console.log('Login Failed:', error),
    scope: 'https://www.googleapis.com/auth/drive.file',
    flow: 'auth-code',
  });
  
  const login = () => {
    if (!isGoogleAuthAvailable) {
      alert(t('google_auth_unavailable'));
      return;
    }
    googleLogin();
  };
  
  const getAccessToken = useCallback(async () => {
    if (!tokenResponse?.access_token) {
        return null;
    }

    const isExpired = new Date().getTime() > (tokenResponse.expiry_date - 60000);

    if (!isExpired) {
        return tokenResponse.access_token;
    }

    if (!tokenResponse.refresh_token) {
        console.error("Access token expired, but no refresh token available.");
        logout();
        return null;
    }

    try {
        const res = await fetch('/api/auth/google/refresh-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: tokenResponse.refresh_token }),
        });

        if (!res.ok) {
            let errorMsg = `Token refresh failed with status ${res.status}`;
            try {
                const errorBody = await res.json();
                errorMsg = errorBody.error || errorMsg;
            } catch (e) {}
            throw new Error(errorMsg);
        }

        const newTokens = await res.json();
        const updatedTokenResponse = {
            ...tokenResponse,
            access_token: newTokens.access_token,
            expiry_date: newTokens.expiry_date,
        };

        window.localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify(updatedTokenResponse));
        setTokenResponse(updatedTokenResponse);
        return updatedTokenResponse.access_token;
    } catch (error) {
        const errorDetails = error.response ? error.response.data : error.message;
        console.error("Failed to refresh access token:", errorDetails);
        showNotification(t('auth_session_expired'), 'error');
        logout();
        return null;
    }
  }, [tokenResponse, logout, showNotification, t]);


  useEffect(() => {
    if (tokenResponse?.access_token && !profile) {
      const fetchProfile = async () => {
        try {
          const res = await fetch(`https://www.googleapis.com/oauth2/v3/userinfo`, {
            headers: {
              Authorization: `Bearer ${tokenResponse.access_token}`,
            },
          });
          if (res.ok) {
            const data = await res.json();
            
            // Registration is now handled in the profile useEffect to ensure it runs on every load
            setProfile(data);
            window.localStorage.setItem(AUTH_PROFILE_KEY, JSON.stringify(data));
          } else {
            console.error('Failed to fetch profile (token might be expired):', res.statusText);
            if (res.status === 401 && tokenResponse.refresh_token) {
                // Let getAccessToken handle the refresh on the next user action.
            } else {
                logout();
            }
          }
        } catch (err) {
            console.error('Error fetching profile:', err);
            logout();
        }
      };
      fetchProfile();
    } else if (!tokenResponse?.access_token && profile) {
      logout();
    }
  }, [tokenResponse, profile, logout]);

  // Handle Push Notification Subscription & User Registration
  useEffect(() => {
    const syncUserAndSubscribe = async () => {
      if (profile && 'Notification' in window && 'serviceWorker' in navigator) {
        
        // Always ensure the user is registered on the backend first.
        // This is idempotent and safe to call on every app load with a profile.
        const userToRegister = {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          picture: profile.picture,
        };

        try {
          const regResponse = await fetch('/api/users/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userToRegister),
          });
          if (!regResponse.ok) {
            throw new Error('Backend registration failed');
          }
        } catch (registerError) {
          console.warn('Could not sync user with backend. Push notifications may not work.', registerError);
          return; // Don't try to subscribe if registration fails
        }
        
        // Now, handle push subscription
        if (Notification.permission === 'granted') {
          console.log('Notification permission already granted.');
          subscribeUserToPush(profile.sub);
        } else if (Notification.permission === 'default') {
          console.log('Requesting notification permission.');
          Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
              console.log('Notification permission granted.');
              subscribeUserToPush(profile.sub);
            } else {
              console.log('Notification permission denied.');
            }
          });
        }
      }
    }
    syncUserAndSubscribe();
  }, [profile]);


  const value = {
    profile: profile ? {
      id: profile.sub,
      name: profile.name,
      givenName: profile.given_name,
      email: profile.email,
      picture: profile.picture,
    } : null,
    login,
    logout,
    getAccessToken,
    isGoogleAuthAvailable,
  };

  return (
    React.createElement(AuthContext.Provider, { value },
      children
    )
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
