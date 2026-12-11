
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import PlatformHeader from './components/PlatformHeader.js';
import Sidebar from './components/Sidebar.js';
import DocumentScannerApp from './components/DocumentScannerApp.js';
import DocumentGeneratorApp from './components/DocumentGeneratorApp.js';
import WorkflowApp from './components/WorkflowApp.js';
import EmployeeDataApp from './components/EmployeeDataApp.js';
import GalleryModal from './components/GalleryModal.js';
import DocumentDetailsModal from './components/DocumentDetailsModal.js';
import MessagingInterface from './components/MessagingInterface.js';
import ChatbotApp from './components/ChatbotApp.js';
import Notification from './components/Notification.js';
import BottomNavBar from './components/BottomNavBar.js';
import HomePage from './components/HomePage.js';
import AdminApp from './components/AdminApp.js';
import PrivacyPolicy from './components/PrivacyPolicy.js';
import { useNotification } from './contexts/NotificationContext.js';
import { useAuth } from './contexts/AuthContext.js';
import { useLocalization } from './contexts/LocalizationContext.js';
import { getQueuedScans, deleteQueuedScan } from './utils/db.js';

const ADMIN_EMAIL = "hmrsmartuoitc@gmail.com";

const App = () => {
  const [activeApp, setActiveApp] = useState('home');
  const [appTaskPayload, setAppTaskPayload] = useState(null);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [attachmentFromGallery, setAttachmentFromGallery] = useState(null);
  const [viewingDocument, setViewingDocument] = useState(null);
  const [appSettings, setAppSettings] = useState({
      enableScanner: true,
      enableGenerator: true,
      enableChatbot: true,
      enableWorkflows: true,
      enableMessaging: true,
      enableStore: true
  });

  const { showNotification } = useNotification();
  const { profile } = useAuth();
  const { t } = useLocalization();
  const isSyncing = useRef(false);

  // Memoized context for the AI Assistant
  const currentUIContext = useMemo(() => ({
    activeApp,
    viewingDocument: viewingDocument ? { id: viewingDocument.id, name: viewingDocument.name, type: viewingDocument.type, path: viewingDocument.path } : null,
    selectedConversationId
  }), [activeApp, viewingDocument, selectedConversationId]);

  useEffect(() => {
      const fetchSettings = async () => {
          if (profile?.email === ADMIN_EMAIL) {
             try {
                const response = await fetch(`/api/admin/settings?adminEmail=${profile.email}`);
                if (response.ok) {
                    const data = await response.json();
                    setAppSettings(data);
                }
             } catch (e) { console.error(e); }
          }
      };
      fetchSettings();
  }, [profile]);

  const syncOfflineScans = useCallback(async () => {
    if (isSyncing.current || !navigator.onLine || !profile) return;
    isSyncing.current = true;
    try {
        const queuedScans = await getQueuedScans();
        if (queuedScans.length > 0) {
            showNotification(t('sync_started').replace('{count}', queuedScans.length), 'info');
            let successCount = 0;
            for (const scan of queuedScans) {
                try {
                    const formData = new FormData();
                    formData.append('file', scan.blob, scan.fileName);
                    formData.append('folderId', scan.folderId);
                    formData.append('user', JSON.stringify({ id: profile.id, name: profile.name }));
                    const response = await fetch('/api/upload', { method: 'POST', body: formData });
                    if (response.ok) { await deleteQueuedScan(scan.id); successCount++; }
                } catch (e) { if (!navigator.onLine) break; }
            }
            if (successCount > 0) showNotification(t('sync_success').replace('{count}', successCount), 'success');
        }
    } catch (e) { console.error(e); } finally { isSyncing.current = false; }
  }, [profile, showNotification, t]);

  useEffect(() => {
    window.syncOfflineScans = syncOfflineScans;
    window.addEventListener('online', syncOfflineScans);
    syncOfflineScans();
    return () => { window.removeEventListener('online', syncOfflineScans); delete window.syncOfflineScans; };
  }, [syncOfflineScans]);

  const handleDocIdParam = useCallback(async (docId) => {
    if (docId && !viewingDocument) {
      try {
        const response = await fetch(`/api/documents/${docId}`);
        if (response.ok) { const doc = await response.json(); setViewingDocument(doc); }
        else { const url = new URL(window.location); url.searchParams.delete('docId'); window.history.replaceState({}, '', url); }
      } catch (error) { console.error(error); }
    }
  }, [viewingDocument]);
  
  useEffect(() => {
    if (!profile) return;
    const urlParams = new URLSearchParams(window.location.search);
    const conversationId = urlParams.get('conversationId');
    const docId = urlParams.get('docId');
    if (conversationId) { setSelectedConversationId(conversationId); setActiveApp('messaging'); }
    else if (docId) handleDocIdParam(docId);
    const handlePopState = () => {
        if (!profile) return;
        const params = new URLSearchParams(window.location.search);
        setSelectedConversationId(params.get('conversationId'));
        handleDocIdParam(params.get('docId'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [handleDocIdParam, profile]);

  const handleSelectForAttachment = useCallback(async (doc) => {
    if (doc.type === 'image' || doc.type === 'pdf') {
      try {
        const response = await fetch(doc.path);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
            setAttachmentFromGallery({ name: doc.name, type: blob.type, base64: reader.result.split(',')[1] });
            setActiveApp('generator');
            setViewingDocument(null);
        };
        reader.readAsDataURL(blob);
      } catch (error) { alert("Failed to load document."); }
    } else alert('Only image and PDF documents can be used as attachments.');
  }, []);

  const handleAttachmentFromData = useCallback((attachmentData) => {
      setAttachmentFromGallery(attachmentData);
      setActiveApp('generator');
  }, []);
  
  const openDocumentDetails = useCallback((doc) => { setViewingDocument(doc); setIsGalleryOpen(false); }, []);
  const closeDocumentDetails = useCallback(() => setViewingDocument(null), []);
  
  const handleNavigate = useCallback((link) => {
    const url = new URL(link, window.location.origin);
    window.history.pushState({}, '', url);
    const conversationId = url.searchParams.get('conversationId');
    const docId = url.searchParams.get('docId');
    if (conversationId) { setSelectedConversationId(conversationId); setActiveApp('messaging'); }
    else if (docId) handleDocIdParam(docId);
  }, [handleDocIdParam]);

  const handleAppNavigation = useCallback((appId, payload = null) => {
      // Enhanced logic for context-aware navigation from AI
      if (appId === 'generator' && payload && typeof payload === 'object' && payload.use_context && viewingDocument) {
          handleSelectForAttachment(viewingDocument);
          setAppTaskPayload(payload.app_params || "");
          return;
      }

      setAppTaskPayload(payload);
      if (appId === 'home' || appId === 'privacy') { setActiveApp(appId); return; }
      if (!profile) { showNotification(t('login_required_to_access'), 'info'); setActiveApp('home'); return; }
      if (appId === 'admin' && profile.email !== ADMIN_EMAIL) { showNotification('Access Denied', 'error'); return; }
      setActiveApp(appId);
  }, [profile, t, showNotification, viewingDocument, handleSelectForAttachment]);

  const handleGalleryClick = useCallback(() => {
      if (!profile) { showNotification(t('login_required_to_access'), 'info'); return; }
      setIsGalleryOpen(true);
  }, [profile, t, showNotification]);

  const clearTaskPayload = useCallback(() => setAppTaskPayload(null), []);
  
  const renderActiveApp = () => {
    switch (activeApp) {
      case 'home': return React.createElement(HomePage, { onNavigate: handleAppNavigation, onGalleryClick: handleGalleryClick });
      case 'scanner': return React.createElement(DocumentScannerApp, { onScanComplete: () => {}, onUseAsAttachment: handleAttachmentFromData, initialTask: appTaskPayload, onTaskConsumed: clearTaskPayload });
      case 'generator': return React.createElement(DocumentGeneratorApp, { attachment: attachmentFromGallery, initialTask: appTaskPayload, onTaskConsumed: clearTaskPayload });
      case 'workflow': return React.createElement(WorkflowApp, null);
      case 'employees': return React.createElement(EmployeeDataApp, { initialTask: appTaskPayload, onTaskConsumed: clearTaskPayload });
      case 'messaging': return React.createElement(MessagingInterface, { selectedConversationId: selectedConversationId, setSelectedConversationId: setSelectedConversationId, initialTask: appTaskPayload, onTaskConsumed: clearTaskPayload });
      case 'admin': return React.createElement(AdminApp, null);
      case 'privacy': return React.createElement(PrivacyPolicy, { onBack: () => handleAppNavigation('home') });
      default: return React.createElement(HomePage, { onNavigate: handleAppNavigation, onGalleryClick: handleGalleryClick });
    }
  }

  return (
    React.createElement('div', { className: "h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex relative" },
      React.createElement(Sidebar, { activeApp: activeApp, setActiveApp: handleAppNavigation, onGalleryClick: handleGalleryClick }),
      React.createElement('div', { className: "flex-grow flex flex-col overflow-hidden" },
        React.createElement(PlatformHeader, { setActiveApp: handleAppNavigation, onNavigate: handleNavigate }),
        React.createElement('div', { id: "main-scroll-container", className: "flex-grow overflow-y-auto" }, renderActiveApp()),
        React.createElement(BottomNavBar, { activeApp: activeApp, setActiveApp: handleAppNavigation, onGalleryClick: handleGalleryClick })
      ),
      React.createElement(ChatbotApp, { onNavigate: handleAppNavigation, onGalleryOpen: handleGalleryClick, currentContext: currentUIContext }),
      isGalleryOpen && React.createElement(GalleryModal, { onClose: () => setIsGalleryOpen(false), onOpenDocument: openDocumentDetails }),
      viewingDocument && React.createElement(DocumentDetailsModal, { doc: viewingDocument, onClose: closeDocumentDetails, onUseAsAttachment: handleSelectForAttachment }),
      React.createElement(Notification, null)
    )
  );
};

export default App;
