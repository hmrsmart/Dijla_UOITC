import React from 'react';
import { useNotification } from '../contexts/NotificationContext.js';
import { CheckIcon, ErrorIcon, InfoIcon, CloseIcon } from './icons.js';

const Notification = () => {
  const { notification, hideNotification } = useNotification();

  if (!notification) {
    return null;
  }

  const { message, type } = notification;

  const baseClasses = "fixed bottom-5 right-5 z-[100] flex items-center p-4 max-w-sm w-full rounded-lg shadow-lg text-white animate-fade-in";
  const typeClasses = {
    info: 'bg-blue-600',
    success: 'bg-green-600',
    error: 'bg-red-600',
  };

  const Icon = {
      success: CheckIcon,
      error: ErrorIcon,
      info: InfoIcon
  }[type];

  return React.createElement('div', {
    className: `${baseClasses} ${typeClasses[type] || typeClasses.info}`,
    role: "alert"
  },
    React.createElement('div', { className: "flex-shrink-0" },
        React.createElement(Icon, { className: "w-6 h-6" })
    ),
    React.createElement('div', { className: "ms-3 text-sm font-medium" }, message),
    React.createElement('button', {
      type: "button",
      className: "ms-auto -mx-1.5 -my-1.5 bg-white/20 text-white rounded-lg focus:ring-2 focus:ring-white p-1.5 hover:bg-white/30 inline-flex items-center justify-center h-8 w-8",
      'aria-label': "Close",
      onClick: hideNotification
    },
      React.createElement('span', { className: "sr-only" }, "Close"),
      React.createElement(CloseIcon, { className: "w-5 h-5" })
    )
  );
};

export default Notification;
