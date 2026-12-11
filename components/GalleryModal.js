
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { CancelIcon, TrashIcon, FolderIcon, FileUploadIcon, ArchiveBoxArrowDownIcon, PdfIcon, CheckCircleIcon, ClipIcon, PencilIcon, InfoIcon } from './icons.js';
import Spinner from './Spinner.js';
import ContextMenu from './ContextMenu.js';

const LazyImage = ({ src, alt, className }) => {
    const [loaded, setLoaded] = useState(false);
    return (
        React.createElement('div', { className: `relative overflow-hidden ${className}` },
            !loaded && React.createElement('div', { className: "absolute inset-0 bg-slate-200 dark:bg-slate-700 animate-pulse" }),
            React.createElement('img', {
                src: src,
                alt: alt,
                loading: "lazy",
                onLoad: () => setLoaded(true),
                className: `w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`
            })
        )
    );
};

const PropertiesModal = ({ item, type, onClose }) => {
    const { t, language } = useLocalization();
    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black/50 z-[110]", onClick: onClose }),
            React.createElement('div', { className: "fixed inset-0 z-[120] flex items-center justify-center p-4" },
                React.createElement('div', { className: "bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-6 w-full max-w-sm" },
                    React.createElement('div', { className: "flex justify-between items-center mb-4" },
                        React.createElement('h3', { className: "text-lg font-bold" }, t('item_properties')),
                        React.createElement('button', { onClick: onClose }, React.createElement(CancelIcon, { className: "w-5 h-5" }))
                    ),
                    React.createElement('div', { className: "space-y-4" },
                        React.createElement('div', null,
                            React.createElement('p', { className: "text-xs font-bold text-slate-500 uppercase" }, t('table_name')),
                            React.createElement('p', { className: "text-sm font-medium break-all" }, item.name)
                        ),
                        React.createElement('div', null,
                            React.createElement('p', { className: "text-xs font-bold text-slate-500 uppercase" }, t('file_type')),
                            React.createElement('p', { className: "text-sm font-medium" }, type === 'folder' ? 'Folder' : (item.fileType || item.type))
                        ),
                        React.createElement('div', null,
                            React.createElement('p', { className: "text-xs font-bold text-slate-500 uppercase" }, t('created_at')),
                            React.createElement('p', { className: "text-sm font-medium" }, new Date(item.createdAt).toLocaleString(language === 'ar' ? 'ar-IQ' : 'en-US'))
                        ),
                        type === 'doc' && React.createElement('div', null,
                            React.createElement('p', { className: "text-xs font-bold text-slate-500 uppercase" }, t('owner')),
                            React.createElement('p', { className: "text-sm font-medium" }, item.ownerName)
                        )
                    ),
                    React.createElement('button', { onClick: onClose, className: "mt-6 w-full py-2 bg-blue-600 text-white rounded-lg font-bold" }, t('close'))
                )
            )
        )
    );
};

const GalleryModal = ({ onClose, onOpenDocument }) => {
  const { t } = useLocalization();
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('my_files'); 
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [path, setPath] = useState([{ id: null, name: t('home') }]);
  const [folders, setFolders] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState(new Set()); 
  const [clipboard, setClipboard] = useState(null); 
  const [contextMenu, setContextMenu] = useState(null);
  const [propertiesItem, setPropertiesItem] = useState(null);

  const fileInputRef = useRef(null);

  const fetchData = useCallback(async () => {
    if (!profile) { setIsLoading(false); return; };
    setIsLoading(true);
    try {
      const response = await fetch(`/api/items?folderId=${currentFolderId}&type=${activeTab}&userId=${profile.id}`);
      if (!response.ok) throw new Error('Failed to fetch items');
      const { folders, documents } = await response.json();
      setFolders(folders);
      setDocuments(documents);
      setSelectedItems(new Set()); 
      setIsSelectionMode(false);
    } catch (error) { console.error(error); } finally { setIsLoading(false); }
  }, [currentFolderId, activeTab, profile]);

  useEffect(() => { fetchData(); }, [fetchData]);
  
  useEffect(() => { setPath([{ id: null, name: t('home') }]); }, [t]);

  const handleCreateFolder = async () => {
    if (newFolderName.trim()) {
      try {
        const response = await fetch('/api/folders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newFolderName.trim(), parentId: currentFolderId }),
        });
        if (!response.ok) throw new Error('Failed to create folder');
        setNewFolderName(''); setShowNewFolderInput(false); fetchData();
      } catch (error) { console.error(error); }
    }
  };

  const handleFileUpload = async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0 || !profile) return;
    setIsUploading(true);
    try {
      const uploadPromises = Array.from(files).map(file => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folderId', String(currentFolderId));
        formData.append('user', JSON.stringify({ id: profile.id, name: profile.name }));
        return fetch('/api/upload', { method: 'POST', body: formData });
      });
      await Promise.all(uploadPromises);
    } catch (error) { console.error(error); } finally { setIsUploading(false); fetchData(); }
  };

  const handleDownloadAll = () => {
    setIsDownloading(true);
    window.location.href = '/api/download-all';
    setTimeout(() => setIsDownloading(false), 5000);
  };
  
  const toggleSelectionMode = () => { setIsSelectionMode(prev => !prev); setSelectedItems(new Set()); };

  const toggleItemSelection = (id, type) => {
      const key = `${type}:${id}`;
      setSelectedItems(prev => {
          const newSet = new Set(prev);
          if (newSet.has(key)) newSet.delete(key);
          else newSet.add(key);
          return newSet;
      });
  };

  const handleDeleteItems = async (itemsToDelete) => {
      if (itemsToDelete.length === 0) return;
      if (!window.confirm(t('confirm_delete_selected').replace('{count}', itemsToDelete.length))) return;
      setIsLoading(true);
      try {
          const deletePromises = itemsToDelete.map(key => {
              const [type, id] = key.split(':');
              const endpoint = type === 'folder' ? `/api/folders/${id}` : `/api/documents/${id}`;
              return fetch(endpoint, { method: 'DELETE' });
          });
          await Promise.all(deletePromises);
          fetchData();
      } catch (error) { console.error(error); } finally { setIsLoading(false); }
  };

  const handleCopyItems = (items) => { setClipboard({ items: new Set(items), action: 'copy' }); setIsSelectionMode(false); };
  const handleMoveItems = (items) => { setClipboard({ items: new Set(items), action: 'move' }); setIsSelectionMode(false); };

  const handlePaste = async () => {
      if (!clipboard) return;
      setIsLoading(true);
      try {
          const endpoint = clipboard.action === 'move' ? '/api/items/move' : '/api/items/copy';
          const response = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemIds: Array.from(clipboard.items), targetFolderId: String(currentFolderId) })
          });
          if (!response.ok) throw new Error('Paste failed');
          setClipboard(null); fetchData();
      } catch (error) { console.error(error); } finally { setIsLoading(false); }
  };

  const handleRename = async (item, type) => {
      const newName = prompt(t('enter_new_name'), item.name);
      if (newName && newName !== item.name) {
          setIsLoading(true);
          try {
              const endpoint = type === 'folder' ? `/api/folders/${item.id}` : `/api/documents/${item.id}`;
              await fetch(endpoint, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ name: newName })
              });
              fetchData();
          } catch (e) { console.error(e); } finally { setIsLoading(false); }
      }
  };

  const onDragStart = (e, id, type) => {
      e.dataTransfer.setData('itemId', `${type}:${id}`);
      e.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = (e) => { e.preventDefault(); };

  const onDrop = async (e, targetFolderId) => {
      e.preventDefault();
      const itemId = e.dataTransfer.getData('itemId');
      if (!itemId || itemId === `folder:${targetFolderId}`) return;
      setIsLoading(true);
      try {
          await fetch('/api/items/move', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ itemIds: [itemId], targetFolderId: String(targetFolderId) })
          });
          fetchData();
      } catch (e) { console.error(e); } finally { setIsLoading(false); }
  };

  const openFolder = (folder) => {
    if (isSelectionMode) { toggleItemSelection(folder.id, 'folder'); return; }
    setCurrentFolderId(folder.id);
    setPath(prev => [...prev, { id: folder.id, name: folder.name }]);
  };
  
  const handleDocumentClick = (doc) => {
      if (isSelectionMode) toggleItemSelection(doc.id, 'doc');
      else onOpenDocument(doc);
  };

  const navigateToPath = (index) => {
    if (isSelectionMode) return;
    const newPath = path.slice(0, index + 1);
    setPath(newPath);
    setCurrentFolderId(newPath[newPath.length - 1].id);
  };
  
  const getStatusBadge = (doc) => {
    const isActionNeeded = activeTab === 'inbox' && !doc.signatures?.some(s => s.userId === profile?.id);
    if (isActionNeeded) return React.createElement('div', {className: "absolute top-1 left-1 text-xs font-bold text-white bg-yellow-600 px-1.5 py-0.5 rounded"}, t('action_needed'));
    const statusMap = { 'Draft': { text: t('status_draft'), bg: 'bg-slate-500' }, 'Sent': { text: t('status_sent'), bg: 'bg-blue-500' }, 'Signed': { text: t('status_signed'), bg: 'bg-purple-500' }, 'Completed': { text: t('status_completed'), bg: 'bg-green-600' } };
    const statusInfo = statusMap[doc.status] || { text: doc.status, bg: 'bg-slate-500' };
    return React.createElement('div', {className: `absolute top-1 left-1 text-xs font-bold text-white ${statusInfo.bg} px-1.5 py-0.5 rounded`}, statusInfo.text);
  };

  const handleContextMenu = (e, item, type) => {
      e.preventDefault();
      const key = `${type}:${item.id}`;
      const options = [
          { label: t('select_items'), icon: CheckCircleIcon, action: () => { setIsSelectionMode(true); toggleItemSelection(item.id, type); } },
          { divider: true },
          { label: t('rename_item'), icon: PencilIcon, action: () => handleRename(item, type) },
          { label: t('copy'), icon: ClipIcon, action: () => handleCopyItems([key]) },
          { label: t('move'), icon: PencilIcon, action: () => handleMoveItems([key]) },
          { divider: true },
          { label: t('properties'), icon: InfoIcon, action: () => setPropertiesItem({ item, type }) },
          { label: t('delete'), icon: TrashIcon, danger: true, action: () => handleDeleteItems([key]) }
      ];
      setContextMenu({ x: e.clientX, y: e.clientY, options });
  };

  const renderContent = () => {
    if (!profile) return React.createElement('div', { className: "text-center text-slate-400 py-10" }, React.createElement('h3', { className: "text-lg font-semibold text-slate-700 dark:text-slate-200" }, t('login_with_google')), React.createElement('p', { className: "text-sm mt-2 text-slate-600 dark:text-slate-400" }, "Please log in to view and manage your documents."));
    if (isLoading) return React.createElement('div', { className: "flex-grow flex items-center justify-center" }, React.createElement(Spinner));
    const isEmpty = folders.length === 0 && documents.length === 0;
    if (isEmpty) return (React.createElement('div', { onDrop: (e) => onDrop(e, currentFolderId), onDragOver: onDragOver, className: "text-center text-slate-500 py-10 min-h-[300px]" }, React.createElement(FolderIcon, { className: "mx-auto mb-4 w-20 h-20 text-slate-400 dark:text-slate-500" }), React.createElement('h3', { className: "text-lg font-semibold text-slate-700 dark:text-slate-200" }, currentFolderId === null ? t('gallery_empty_title') : t('folder_empty_title')), React.createElement('p', { className: "text-sm text-slate-600 dark:text-slate-400" }, currentFolderId === null ? t('gallery_empty_desc') : t('folder_empty_desc'))));

    return (
        React.createElement('div', { onDrop: (e) => onDrop(e, currentFolderId), onDragOver: onDragOver, className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 p-4 min-h-[300px]" },
          folders.map(folder => {
             const isSelected = selectedItems.has(`folder:${folder.id}`);
             return (
                React.createElement('div', { key: folder.id, className: "group relative", draggable: true, onDragStart: (e) => onDragStart(e, folder.id, 'folder'), onDragOver: onDragOver, onDrop: (e) => { e.stopPropagation(); onDrop(e, folder.id); }, onContextMenu: (e) => handleContextMenu(e, folder, 'folder') },
                    React.createElement('button', { onClick: () => openFolder(folder), className: `w-full flex flex-col items-center justify-center p-3 text-center bg-white hover:bg-slate-50 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 rounded-lg aspect-square relative ${isSelected ? 'border-blue-500 ring-2 ring-blue-500' : ''}` },
                    isSelected && React.createElement('div', { className: "absolute top-2 right-2 bg-blue-500 rounded-full p-1" }, React.createElement(CheckCircleIcon, { className: "w-4 h-4 text-white" })),
                    React.createElement(FolderIcon, { className: "text-blue-500 dark:text-blue-400 mb-2 w-16 h-16" }),
                    React.createElement('span', { className: "text-sm font-medium text-slate-800 dark:text-slate-200 break-all" }, folder.name))
                )
             );
          }),
          documents.map(doc => {
            const isSelected = selectedItems.has(`doc:${doc.id}`);
            return (
                React.createElement('div', { key: doc.id, className: "group relative", draggable: true, onDragStart: (e) => onDragStart(e, doc.id, 'doc'), onContextMenu: (e) => handleContextMenu(e, doc, 'doc') },
                    React.createElement('button', { onClick: () => handleDocumentClick(doc), className: `w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-center overflow-hidden aspect-square ${isSelected ? 'border-blue-500 ring-2 ring-blue-500' : 'hover:border-blue-500'}` },
                        isSelected && React.createElement('div', { className: "absolute top-2 right-2 bg-blue-500 rounded-full p-1 z-10" }, React.createElement(CheckCircleIcon, { className: "w-4 h-4 text-white" })),
                        doc.type === 'image' ? (React.createElement(LazyImage, { src: doc.path, alt: doc.name, className: "w-full h-full" })) : (React.createElement('div', { className: "flex flex-col items-center text-center p-2" }, React.createElement(PdfIcon, { className: "text-red-500 dark:text-red-400 mb-2 w-16 h-16" }), React.createElement('span', { className: "text-sm font-medium text-slate-800 dark:text-slate-200 break-all" }, doc.name))),
                        getStatusBadge(doc)
                    )
                )
            );
          })
        )
      );
  };

  return (
    React.createElement(React.Fragment, null,
        React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
        React.createElement('div', { className: "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 animate-fade-in", tabIndex: "-1", role: "dialog", 'aria-modal': "true" },
            React.createElement('div', { className: "relative bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sm:rounded-lg shadow-xl flex flex-col w-full h-full sm:w-11/12 sm:max-w-6xl sm:max-h-[90vh]", onClick: (e) => e.stopPropagation() },
                React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-slate-200 dark:border-slate-700" },
                    React.createElement('div', null, React.createElement('h5', { className: "text-lg font-bold" }, t('gallery_title')), React.createElement('nav', { 'aria-label': "breadcrumb" }, React.createElement('ol', { className: "flex flex-wrap items-center space-x-1 text-sm text-slate-500 dark:text-slate-400" }, path.map((p, i) => (React.createElement('li', { key: p.id || 'home', className: "flex items-center" }, i > 0 && React.createElement('span', {className: "mx-2"}, '/'), i < path.length - 1 ? React.createElement('a', { href: '#', className:"hover:underline", onClick: (e) => { e.preventDefault(); navigateToPath(i); } }, p.name) : React.createElement('span', { className: "text-slate-800 dark:text-slate-100 font-semibold" }, p.name))))))),
                    React.createElement('div', { className: "flex items-center gap-2 flex-wrap justify-end" },
                        activeTab === 'my_files' && (React.createElement(React.Fragment, null, selectedItems.size > 0 && (React.createElement('div', { className: "flex gap-1" }, React.createElement('button', { onClick: () => handleCopyItems(Array.from(selectedItems)), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-blue-500 hover:bg-blue-600" }, React.createElement(ClipIcon, { className: "w-5 h-5" }), t('copy')), React.createElement('button', { onClick: () => handleMoveItems(Array.from(selectedItems)), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-indigo-500 hover:bg-indigo-600" }, React.createElement(PencilIcon, { className: "w-5 h-5" }), t('move')), React.createElement('button', { onClick: () => handleDeleteItems(Array.from(selectedItems)), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700" }, React.createElement(TrashIcon, { className: "w-5 h-5" }), t('delete_selected_items')))), clipboard && (React.createElement('button', { onClick: handlePaste, className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700" }, React.createElement(CheckCircleIcon, { className: "w-5 h-5" }), clipboard.action === 'move' ? t('move_here') : t('copy_here'))), React.createElement('button', { onClick: toggleSelectionMode, disabled: !profile || (folders.length === 0 && documents.length === 0), className: `flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white ${isSelectionMode ? 'bg-slate-600' : 'bg-slate-700 hover:bg-slate-600'} disabled:opacity-50` }, React.createElement(CheckCircleIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, isSelectionMode ? t('cancel_selection') : t('select_items'))))),
                        !isSelectionMode && (React.createElement(React.Fragment, null, !showNewFolderInput ? (React.createElement('button', { onClick: () => setShowNewFolderInput(true), disabled: !profile, className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-slate-700 hover:bg-slate-600 disabled:opacity-50" }, React.createElement(FolderIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('create_folder')))) : (React.createElement('div', { className: "flex items-center gap-1" }, React.createElement('input', { type: "text", value: newFolderName, onChange: (e) => setNewFolderName(e.target.value), onKeyDown: (e) => e.key === 'Enter' && handleCreateFolder(), placeholder: t('new_folder_prompt'), className: "block w-full rounded-md border-slate-300 dark:border-slate-600 bg-white text-black shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm", autoFocus: true }), React.createElement('button', { onClick: handleCreateFolder, className: "px-3 py-1.5 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700" }, "OK"), React.createElement('button', { onClick: () => setShowNewFolderInput(false), className: "px-3 py-1.5 rounded-md text-sm font-medium text-white bg-slate-600 hover:bg-slate-500" }, "X"))), React.createElement('button', { onClick: () => fileInputRef.current?.click(), disabled: isUploading || !profile, className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-slate-700 hover:bg-slate-600 disabled:opacity-50" }, isUploading ? React.createElement('svg', {className: "animate-spin h-5 w-5", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24"}, React.createElement('circle', {className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4"}), React.createElement('path', {className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"})) : React.createElement(FileUploadIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, isUploading ? t('uploading') : t('upload_file'))), React.createElement('button', { onClick: handleDownloadAll, disabled: isDownloading, className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-slate-700 hover:bg-slate-600" }, isDownloading ? React.createElement('svg', {className: "animate-spin h-5 w-5", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24"}, React.createElement('circle', {className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4"}), React.createElement('path', {className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"})) : React.createElement(ArchiveBoxArrowDownIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, "Download All")))),
                        React.createElement('button', { type:"button", className: "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': "Close", onClick: onClose }, React.createElement(CancelIcon, { className: "w-6 h-6" }))
                    )
                ),
                React.createElement('div', { className: "border-b border-slate-200 dark:border-slate-700" }, React.createElement('div', { className: "flex space-x-4 px-4" }, React.createElement('button', { onClick: () => setActiveTab('my_files'), className: `py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'my_files' ? 'border-blue-500 text-blue-500' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'}` }, t('my_files')), React.createElement('button', { onClick: () => setActiveTab('inbox'), className: `py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'inbox' ? 'border-blue-500 text-blue-500' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'}` }, t('inbox')))),
                React.createElement('div', { id: "gallery-scroll-container", className: "overflow-y-auto" }, renderContent())
            )
        ),
        React.createElement('input', { type: "file", ref: fileInputRef, onChange: handleFileUpload, multiple: true, className: "hidden", accept: "image/png, image/jpeg, application/pdf" }),
        contextMenu && React.createElement(ContextMenu, { ...contextMenu, onClose: () => setContextMenu(null) }),
        propertiesItem && React.createElement(PropertiesModal, { ...propertiesItem, onClose: () => setPropertiesItem(null) })
    )
  );
};

export default GalleryModal;
