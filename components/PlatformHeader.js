
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization, useTheme } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { useWebSocket } from '../contexts/WebSocketContext.js';
import { SmartUoitcIcon, MessageIcon, BellIcon, WorkflowIcon, GoogleIcon, InstallIcon } from './icons.js';

const SunIcon = (props) => (
    React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24", strokeWidth: 1.5, stroke: "currentColor", ...props },
      React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", d: "M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" })
    )
);
  
const MoonIcon = (props) => (
    React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24", strokeWidth: 1.5, stroke: "currentColor", ...props },
      React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", d: "M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25c0 5.385 4.365 9.75 9.75 9.75 2.572 0 4.921-.994 6.697-2.648z" })
    )
);

const ThemeToggle = () => {
    const { theme, toggleTheme } = useTheme();

    return (
        React.createElement('button', {
            onClick: toggleTheme,
            className: "bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:white rounded-full p-2",
            title: "Toggle theme"
        },
            theme === 'light' 
                ? React.createElement(MoonIcon, { className: "h-5 w-5" }) 
                : React.createElement(SunIcon, { className: "h-5 w-5" })
        )
    );
};

const OnlineStatusIndicator = ({ isOnline, t }) => {
    const baseClasses = "w-3 h-3 rounded-full flex-shrink-0 transition-colors duration-500";
    const onlineClasses = "bg-green-500 animate-pulse";
    const offlineClasses = "bg-red-500";
    const title = isOnline ? 'Online' : t('offline_mode');
    
    return (
        React.createElement('div', { 
            className: "flex items-center gap-2",
            title: title
        },
            React.createElement('span', { className: `${baseClasses} ${isOnline ? onlineClasses : offlineClasses}` }),
            !isOnline && React.createElement('span', { className: "text-red-500 dark:text-red-400 text-xs hidden sm:inline" }, t('offline_mode'))
        )
    );
};


const PlatformHeader = ({ setActiveApp, onNavigate }) => {
  const { language, setLanguage, t } = useLocalization();
  const { profile, login, logout, isGoogleAuthAvailable } = useAuth();
  const { isConnected } = useWebSocket();
  
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
      const handleBeforeInstallPrompt = (e) => {
          e.preventDefault();
          setInstallPrompt(e);
      };

      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

      return () => {
          window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      };
  }, []);

  const handleInstallClick = async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
          setInstallPrompt(null);
      }
  };

  const fetchNotifications = useCallback(async () => {
      if (!profile) return;
      try {
        const response = await fetch(`/api/notifications?userId=${profile.id}`);
        if (response.ok) {
            const data = await response.json();
            setNotifications(data);
            setUnreadCount(data.filter(n => !n.read).length);
        }
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      }
    }, [profile]);

  useEffect(() => {
    fetchNotifications();
    
    const channel = new BroadcastChannel('notification-channel');
    const handleMessage = (event) => {
        if (event.data.type === 'refetch-notifications') {
            fetchNotifications();
        }
    };
    channel.addEventListener('message', handleMessage);
    
    return () => {
        channel.removeEventListener('message', handleMessage);
        channel.close();
    };

  }, [fetchNotifications]);
  
  const handleNotificationClick = (notification) => {
    setIsNotificationOpen(false);
    onNavigate(notification.link);
  };
  
  const markAllAsRead = async () => {
      if (!profile || unreadCount === 0) return;
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      
      try {
          await fetch('/api/notifications/mark-read', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: profile.id })
          });
      } catch (error) {
          console.error("Failed to mark notifications as read:", error);
          fetchNotifications();
      }
  };

  const AuthControls = () => {
    if (profile) {
      return (
        React.createElement('details', { className: "relative" },
            React.createElement('summary', { className: "list-none cursor-pointer flex items-center gap-2" },
                React.createElement('img', { src: profile.picture, alt: profile.name, className: "rounded-full w-8 h-8" }),
                React.createElement('span', { className: "hidden md:inline text-sm font-medium" }, profile.givenName)
            ),
            React.createElement('ul', { className: "absolute rtl:left-0 ltr:right-0 mt-2 w-48 origin-top-right rounded-md bg-white dark:bg-slate-800 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none py-1 z-50" },
                React.createElement('li', null, React.createElement('a', { className: "block px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700", href: "#", onClick: (e) => { e.preventDefault(); logout(); } }, t('logout')))
            )
        )
      );
    }
    return (
      React.createElement('button', { 
          onClick: () => login(), 
          className: `flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium ${isGoogleAuthAvailable ? 'text-slate-800 bg-slate-100 border border-slate-300 hover:bg-slate-200 dark:text-white dark:bg-slate-700 dark:border-slate-600 dark:hover:bg-slate-600' : 'text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-not-allowed'}`,
          disabled: !isGoogleAuthAvailable,
          title: !isGoogleAuthAvailable ? t('google_auth_unavailable') : ""
        },
        React.createElement(GoogleIcon, null),
        React.createElement('span', { className: "hidden md:inline" }, t('login_with_google'))
      )
    );
  };
  
  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const then = new Date(timestamp);
    const seconds = Math.floor((now - then) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return "just now";
  };


  return (
    React.createElement('header', { className: "w-full bg-white dark:bg-slate-800 py-2 px-4 border-b border-slate-200 dark:border-slate-700 flex-shrink-0 flex items-center justify-between relative z-20" },
      React.createElement('div', { className: "flex items-center gap-2 sm:gap-4" },
        React.createElement('button', { 
          onClick: () => setActiveApp('home'), 
          className: "flex items-center gap-2 sm:gap-3 text-left"
        },
          React.createElement(SmartUoitcIcon, { className: "h-auto w-auto max-h-10 max-w-[120px] object-contain" }),
          React.createElement('h1', { className: "hidden sm:block text-lg font-bold text-slate-800 dark:text-slate-100" }, "Smart UOITC")
        )
      ),
      React.createElement('div', { className: "flex items-center gap-3 sm:gap-4" },
        React.createElement(OnlineStatusIndicator, { isOnline: isConnected, t: t }),
        installPrompt && (
            React.createElement('button', {
                onClick: handleInstallClick,
                className: "flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-full hover:bg-blue-700 text-xs font-bold shadow-md animate-pulse",
                title: t('install_app')
            },
                React.createElement(InstallIcon, { className: "w-4 h-4" }),
                React.createElement('span', { className: "hidden sm:inline" }, t('install_app'))
            )
        ),
        profile && React.createElement('div', { className: "relative" },
            React.createElement('button', {
                onClick: () => { setIsNotificationOpen(prev => !prev); if(!isNotificationOpen) markAllAsRead(); },
                className: "relative bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-full p-2",
                title: t('notifications')
            },
                React.createElement(BellIcon, { className: "h-5 w-5" }),
                unreadCount > 0 && React.createElement('span', { className: "absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-xs" }, unreadCount)
            ),
            isNotificationOpen && (
                React.createElement('div', { className: "absolute rtl:left-0 ltr:right-0 mt-2 w-[95vw] max-w-sm sm:w-80 origin-top-right rounded-md bg-white dark:bg-slate-800 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none z-50 animate-fade-in" },
                    React.createElement('div', { className: "p-2 flex justify-between items-center border-b border-slate-200 dark:border-slate-700" },
                        React.createElement('h3', { className: "font-semibold" }, t('notifications')),
                        notifications.length > 0 && React.createElement('button', { onClick: markAllAsRead, className: "text-xs text-blue-500 dark:text-blue-400 hover:underline" }, t('mark_all_as_read'))
                    ),
                    React.createElement('ul', { className: "max-h-96 overflow-y-auto" },
                        notifications.length > 0 ? notifications.map(n => (
                            React.createElement('li', { key: n.id, className: `border-b border-slate-200 dark:border-slate-700 last:border-b-0 ${!n.read ? 'bg-blue-50 dark:bg-blue-900/30' : ''}` },
                                React.createElement('a', { href: "#", onClick: e => { e.preventDefault(); handleNotificationClick(n); }, className: "block p-3 hover:bg-slate-100 dark:hover:bg-slate-700" },
                                    React.createElement('div', { className: "flex items-start gap-3" },
                                        React.createElement('div', { className: "flex-shrink-0" },
                                            n.type === 'message' ? React.createElement(MessageIcon, {className: "w-5 h-5 mt-1 text-slate-500 dark:text-slate-400"}) : React.createElement(WorkflowIcon, {className: "w-5 h-5 mt-1 text-slate-500 dark:text-slate-400"})
                                        ),
                                        React.createElement('div', { className: "flex-grow" },
                                            React.createElement('p', { className: "text-sm font-semibold" }, n.title),
                                            React.createElement('p', { className: "text-xs text-slate-500 dark:text-slate-400" }, n.body),
                                            React.createElement('p', { className: "text-xs text-slate-400 dark:text-slate-500 mt-1" }, formatTimeAgo(n.timestamp))
                                        ),
                                        !n.read && React.createElement('div', { className: "w-2 h-2 bg-blue-500 rounded-full mt-1 flex-shrink-0" })
                                    )
                                )
                            )
                        )) : React.createElement('p', { className: "p-4 text-center text-sm text-slate-500 dark:text-slate-500" }, t('no_notifications'))
                    )
                )
            )
        ),
        React.createElement(ThemeToggle, null),
        React.createElement('div', { className: "flex rounded-md shadow-sm", role:"group" },
            React.createElement('button', { onClick: () => setLanguage('en'), className: `px-3 py-1 text-sm font-medium rounded-l-md ${language === 'en' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-600 dark:text-slate-300 dark:hover:bg-slate-500'}` }, 'EN'),
            React.createElement('button', { onClick: () => setLanguage('ar'), className: `px-3 py-1 text-sm font-medium rounded-r-md ${language === 'ar' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-600 dark:text-slate-300 dark:hover:bg-slate-500'}` }, 'AR')
        ),
        React.createElement('div', { className: "hidden sm:block border-l border-slate-300 dark:border-slate-600 h-8" }),
        React.createElement(AuthControls, null)
      )
    )
  );
};

export default PlatformHeader;
