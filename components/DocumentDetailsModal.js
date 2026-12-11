
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { CancelIcon, TrashIcon, PdfIcon, DownloadIcon, SignIcon, SendIcon, CheckCircleIcon, XCircleIcon, CommentIcon } from './icons.js';
import Spinner from './Spinner.js';
import SignaturePadModal from './SignaturePadModal.js';
import SendDocumentModal from './SendDocumentModal.js';
import SelectWorkflowModal from './SelectWorkflowModal.js';
import WorkflowTimeline from './WorkflowTimeline.js';


const DocumentDetailsModal = ({ doc: initialDoc, onClose, onUseAsAttachment }) => {
  const { t } = useLocalization();
  const { profile } = useAuth();
  const [doc, setDoc] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showSignModal, setShowSignModal] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showSelectWorkflowModal, setShowSelectWorkflowModal] = useState(false);

  // Comment states
  const [showCommentInput, setShowCommentInput] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isSavingComment, setIsSavingComment] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedRecipients, setSelectedRecipients] = useState([]);

  const fetchDocDetails = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
        const response = await fetch(`/api/documents/${initialDoc.id}`);
        if (!response.ok) throw new Error("Failed to fetch document details.");
        const data = await response.json();
        setDoc(data);
    } catch(err) {
        setError(err.message);
    } finally {
        setIsLoading(false);
    }
  }, [initialDoc.id]);

  useEffect(() => {
    fetchDocDetails();
    // Fetch users for comment sharing functionality
    const fetchUsers = async () => {
        try {
            const response = await fetch('/api/users');
            if(response.ok) {
                const users = await response.json();
                setAllUsers(users.filter(u => u.id !== profile?.id));
            }
        } catch(e) { console.error("Failed to fetch users", e); }
    };
    if(profile) fetchUsers();
  }, [fetchDocDetails, profile]);

  const handleDelete = async () => {
      if (!doc || !window.confirm(`Are you sure you want to delete "${doc.name}"? This action cannot be undone.`)) return;

      try {
          const response = await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
          if (!response.ok) throw new Error('Failed to delete document');
          onClose(); // Close modal on success
      } catch (e) {
          console.error("Failed to delete document", e);
          alert("Error: Could not delete the document.");
      }
  };
  
  const handleStartWorkflow = async (workflowTemplateId) => {
    if (!doc || !profile) return;
    try {
        const response = await fetch(`/api/documents/${doc.id}/start-workflow`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ workflowTemplateId, user: { id: profile.id, name: profile.name } })
        });
        if (!response.ok) {
            const errText = await response.text();
            throw new Error(errText || 'Failed to start workflow');
        }
        setShowSelectWorkflowModal(false);
        fetchDocDetails(); // Refresh details
    } catch(e) {
        console.error("Failed to start workflow", e);
        alert(`Error: ${e.message}`);
    }
  };
  
  const handleSendToUsers = async (recipients) => {
    if (!doc || !profile) return;

    const assigneeIds = recipients.map(u => u.id);
    const customWorkflow = {
        name: `Sent to ${recipients.length} user(s)`,
        steps: [{
            name: "Review",
            assigneeIds: assigneeIds
        }]
    };

    try {
        const response = await fetch(`/api/documents/${doc.id}/start-workflow`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                customWorkflow, 
                user: { id: profile.id, name: profile.name } 
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(errText || 'Failed to send document');
        }
        setShowSendModal(false);
        fetchDocDetails();
    } catch(e) {
        console.error("Failed to send document", e);
        alert(`Error: ${e.message}`);
    }
  };
  
  const handleWorkflowAction = async (action) => {
    if (!doc || !profile) return;
    let comment = '';
    if (action === 'reject') {
        comment = prompt(t('rejection_reason_prompt'));
        if (comment === null) return; // User cancelled prompt
    }
    
    try {
        const response = await fetch(`/api/documents/${doc.id}/action`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, comment, user: { id: profile.id, name: profile.name } })
        });
         if (!response.ok) {
            const errText = await response.text();
            throw new Error(errText || `Failed to ${action} document`);
        }
        fetchDocDetails();
    } catch(e) {
        console.error(`Failed to ${action}`, e);
        alert(`Error: ${e.message}`);
    }
  }

  const handleAddComment = async () => {
      if (!commentText.trim() || !doc || !profile) return;
      setIsSavingComment(true);
      try {
          const response = await fetch(`/api/documents/${doc.id}/comment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                  text: commentText, 
                  user: { id: profile.id, name: profile.name },
                  recipients: selectedRecipients // Send selected recipients
              })
          });
          if (!response.ok) throw new Error("Failed to save comment.");
          
          setCommentText('');
          setSelectedRecipients([]); // Reset recipients
          setShowCommentInput(false);
          fetchDocDetails();
      } catch (error) {
          console.error("Error adding comment:", error);
          alert("Failed to add comment.");
      } finally {
          setIsSavingComment(false);
      }
  };

  const toggleRecipient = (user) => {
      setSelectedRecipients(prev => 
        prev.some(u => u.id === user.id) 
          ? prev.filter(u => u.id !== user.id) 
          : [...prev, user]
      );
  };

  const renderStatus = (status) => {
    const statusMap = {
        'Draft': { text: t('status_draft'), bg: 'bg-slate-500', text_color: 'text-white' },
        'In Review': { text: t('status_in_review'), bg: 'bg-blue-200', text_color: 'text-blue-800' },
        'Rejected': { text: t('status_rejected'), bg: 'bg-red-200', text_color: 'text-red-800' },
        'Completed': { text: t('status_completed'), bg: 'bg-green-200', text_color: 'text-green-800' },
    };
    const { text, bg, text_color } = statusMap[status] || { text: status, bg: 'bg-slate-200', text_color: 'text-slate-800' };
    return React.createElement('span', { className: `px-2 py-1 text-sm font-semibold rounded-full ${bg} ${text_color}` }, text);
  };

  const getActionDescription = (event, t) => {
      switch(event.action) {
          case 'created': return t('history_created');
          case 'workflow_started': return t('history_workflow_started').replace('{workflowName}', event.details?.workflowName);
          case 'step_completed': return t('history_step_completed').replace('{stepName}', event.details?.stepName);
          case 'step_rejected': return t('history_step_rejected').replace('{stepName}', event.details?.stepName) + (event.details?.comment ? ` (${event.details.comment})` : '');
          case 'workflow_completed': return t('history_workflow_completed');
          case 'comment_added': return t('history_comment_added').replace('{text}', event.details?.text);
          default: return event.action;
      }
  };
  
  const canDelete = doc && profile && doc.ownerId === profile.id;
  const isOwner = doc && profile && doc.ownerId === profile.id;
  const isWorkflowActionable = doc?.status === 'In Review' && doc.currentStepId && profile;

  const renderContent = () => {
    if (isLoading) return React.createElement('div', { className: "flex-grow flex items-center justify-center" }, React.createElement(Spinner, null));
    if (error || !doc) return React.createElement('div', { className: "text-center text-red-400 p-10" }, "Error loading document details.");
    
    return (
        React.createElement('div', { className: "flex flex-col md:flex-row flex-grow min-h-0" },
            React.createElement('div', { className: "w-full md:w-3/5 lg:w-2/3 bg-white dark:bg-slate-800 p-4 overflow-y-auto flex items-center justify-center border-r border-slate-200 dark:border-slate-700" },
                React.createElement('div', { className: `bg-black rounded-lg flex items-center justify-center overflow-hidden shadow-lg ${doc.type === 'pdf' ? 'w-full h-full min-h-[500px]' : 'aspect-[210/297] max-w-full max-h-full'}` },
                    doc.type === 'image' ? (
                        React.createElement('img', { src: doc.path, alt: doc.name, className: "max-w-full max-h-full object-contain" })
                    ) : doc.type === 'pdf' ? (
                         React.createElement('iframe', { src: doc.path, className: "w-full h-full border-none", title: doc.name })
                    ) : (
                        React.createElement('div', { className: "flex flex-col items-center text-center p-4 text-slate-400" },
                            React.createElement(PdfIcon, { className: "text-red-400 mb-4 w-24 h-24" }),
                            React.createElement('p', null, doc.name)
                        )
                    )
                )
            ),
            React.createElement('div', { className: "w-full md:w-2/5 lg:w-1/3 bg-white dark:bg-slate-900 p-4 overflow-y-auto flex flex-col" },
                React.createElement('h3', { className: "text-xl font-bold break-words text-slate-900 dark:text-white" }, doc.name),
                React.createElement('div', { className: "mt-4 space-y-4" },
                    React.createElement('div', null,
                        React.createElement('dt', { className: "text-sm font-medium text-slate-500 dark:text-slate-400" }, t('status')),
                        React.createElement('dd', { className: "mt-1" }, renderStatus(doc.status))
                    ),
                    React.createElement('div', null,
                        React.createElement('dt', { className: "text-sm font-medium text-slate-500 dark:text-slate-400" }, t('owner')),
                        React.createElement('dd', { className: "mt-1 text-slate-800 dark:text-slate-200" }, doc.ownerName)
                    )
                ),
                doc.workflowTemplateId && (
                    React.createElement(WorkflowTimeline, { doc: doc })
                ),
                
                // Comment Input Area with Sharing
                showCommentInput ? (
                    React.createElement('div', { className: "mt-6 p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700" },
                        React.createElement('h4', { className: "text-sm font-semibold mb-2 text-slate-700 dark:text-slate-300" }, t('add_comment')),
                        React.createElement('textarea', {
                            value: commentText,
                            onChange: (e) => setCommentText(e.target.value),
                            placeholder: t('add_comment_placeholder'),
                            className: "w-full p-2 bg-white border border-slate-300 dark:border-slate-600 rounded text-sm text-black focus:outline-none focus:border-blue-500 resize-none h-24 mb-2"
                        }),
                         React.createElement('div', { className: "mb-2" },
                            React.createElement('p', { className: "text-xs text-slate-500 dark:text-slate-400 mb-1" }, t('also_send_to')),
                            React.createElement('div', { className: "max-h-32 overflow-y-auto border border-slate-300 dark:border-slate-600 rounded p-2 bg-white dark:bg-slate-900" },
                                allUsers.length > 0 ? allUsers.map(user => (
                                    React.createElement('div', { key: user.id, className: "flex items-center mb-1" },
                                        React.createElement('input', {
                                            type: "checkbox",
                                            id: `share-${user.id}`,
                                            checked: selectedRecipients.some(u => u.id === user.id),
                                            onChange: () => toggleRecipient(user),
                                            className: "mr-2"
                                        }),
                                        React.createElement('label', { htmlFor: `share-${user.id}`, className: "text-sm text-slate-700 dark:text-slate-300" }, user.name)
                                    )
                                )) : React.createElement('p', { className: "text-xs text-slate-500" }, t('no_users_found'))
                            )
                        ),
                        React.createElement('div', { className: "flex justify-end gap-2" },
                            React.createElement('button', {
                                onClick: () => setShowCommentInput(false),
                                className: "px-3 py-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                            }, t('cancel')),
                            React.createElement('button', {
                                onClick: handleAddComment,
                                disabled: isSavingComment || !commentText.trim(),
                                className: "px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                            }, isSavingComment ? t('saving') : t('save_comment'))
                        )
                    )
                ) : (
                    React.createElement('button', {
                        onClick: () => setShowCommentInput(true),
                        className: "mt-6 w-full flex items-center justify-center gap-2 p-2 border border-slate-300 dark:border-slate-600 rounded text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    },
                        React.createElement(CommentIcon, { className: "w-4 h-4" }),
                        t('add_comment')
                    )
                ),

                React.createElement('div', { className: "mt-6 border-t border-slate-200 dark:border-slate-700 pt-4" },
                    React.createElement('h4', { className: "text-lg font-semibold mb-3 text-slate-800 dark:text-white" }, t('history_activity_log')),
                    React.createElement('ul', { className: "space-y-3" },
                        doc.history && doc.history.slice().reverse().map((event, idx) => (
                            React.createElement('li', { key: idx, className: "flex gap-3 text-sm" },
                                React.createElement('div', { className: "flex-col items-center" },
                                    React.createElement('div', { className: "w-2 h-2 bg-slate-400 dark:bg-slate-500 rounded-full mt-1.5" })
                                ),
                                React.createElement('div', null,
                                   React.createElement('p', { className: "text-slate-800 dark:text-slate-200" }, 
                                       React.createElement('span', { className: "font-semibold" }, event.userName),
                                       " ",
                                       getActionDescription(event, t)
                                   ),
                                   React.createElement('p', { className: "text-xs text-slate-500" }, new Date(event.timestamp).toLocaleString())
                                )
                            )
                        ))
                    )
                )
            )
        )
    );
  };
  

  return (
    React.createElement(React.Fragment, null,
        React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
        React.createElement('div', { 
            className: "fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 animate-fade-in",
            role: "dialog", 
            'aria-modal': "true" 
        },
            React.createElement('div', { className: "relative bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 sm:rounded-lg shadow-xl flex flex-col w-full h-full sm:w-full sm:max-w-6xl sm:max-h-[90vh]", onClick: (e) => e.stopPropagation() },
                React.createElement('div', { className: "flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700" },
                    React.createElement('h5', { className: "text-lg font-bold" }, t('document_details')),
                    React.createElement('div', { className: "flex items-center gap-2 flex-wrap justify-end" },
                        isOwner && (doc?.status === 'Draft' || doc?.type === 'pdf') && React.createElement('button', { onClick: () => setShowSendModal(true), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700" }, React.createElement(SendIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('send_to_users'))),
                        isOwner && doc?.status === 'Draft' && React.createElement('button', { onClick: () => setShowSelectWorkflowModal(true), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700" }, React.createElement(CheckCircleIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('start_workflow'))),
                        isWorkflowActionable && React.createElement('button', { onClick: () => handleWorkflowAction('reject'), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700" }, React.createElement(XCircleIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('reject'))),
                        isWorkflowActionable && React.createElement('button', { onClick: () => handleWorkflowAction('approve'), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700" }, React.createElement(CheckCircleIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('approve'))),
                        (doc?.type === 'image' || doc?.type === 'pdf') && React.createElement('button', { onClick: () => onUseAsAttachment(doc), className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-slate-700 hover:bg-slate-600" }, React.createElement('span', {className: "hidden sm:inline"}, t('use_as_attachment'))),
                        canDelete && React.createElement('button', { onClick: handleDelete, className: "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700" }, React.createElement(TrashIcon, { className: "w-5 h-5" }), React.createElement('span', {className: "hidden sm:inline"}, t('delete'))),
                        React.createElement('button', { type: "button", className: "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': "Close", onClick: onClose },
                           React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    )
                ),
                renderContent(),
                showSelectWorkflowModal && React.createElement(SelectWorkflowModal, { onClose: () => setShowSelectWorkflowModal(false), onSelect: handleStartWorkflow }),
                showSendModal && React.createElement(SendDocumentModal, { doc: doc, onClose: () => setShowSendModal(false), onSend: handleSendToUsers })
            )
        )
    )
  );
};

export default DocumentDetailsModal;
