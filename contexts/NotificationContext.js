import React, { createContext, useState, useContext, useCallback, useRef } from 'react';

const NotificationContext = createContext(undefined);

export const NotificationProvider = ({ children }) => {
  const [notification, setNotification] = useState(null);
  const timerRef = useRef(null);

  const hideNotification = useCallback(() => {
    setNotification(null);
    if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
    }
  }, []);

  const showNotification = useCallback((message, type = 'info', duration = 4000) => {
    if (timerRef.current) {
        clearTimeout(timerRef.current);
    }
    setNotification({ message, type });
    timerRef.current = setTimeout(() => {
      hideNotification();
    }, duration);
  }, [hideNotification]);

  const value = {
    notification,
    showNotification,
    hideNotification,
  };

  return (
    React.createElement(NotificationContext.Provider, { value },
      children
    )
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};
