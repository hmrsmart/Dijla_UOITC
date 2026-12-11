import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import { CancelIcon, SendIcon } from './icons.js';

const SendDocumentModal = ({ doc, onClose, onSend }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [users, setUsers] = useState([]);
    const [selectedUserIds, setSelectedUserIds] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchUsers = async () => {
            setIsLoading(true);
            try {
                const response = await fetch('/api/users');
                const allUsers = await response.json();
                // Filter out the current user
                const otherUsers = allUsers.filter(u => u.id !== profile.id);
                setUsers(otherUsers);
            } catch (error) {
                console.error("Failed to fetch users", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchUsers();
    }, [profile.id]);

    const handleToggleUser = (userId) => {
        setSelectedUserIds(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        );
    };

    const handleSend = () => {
        const recipients = users.filter(u => selectedUserIds.includes(u.id));
        onSend(recipients);
    };

    const renderUserList = () => {
        if (isLoading) return React.createElement(Spinner, null);
        if (users.length === 0) return React.createElement('p', { className: "text-slate-500 dark:text-gray-400" }, t('no_users_found'));

        return (
            React.createElement('div', { className: "space-y-2" },
                users.map(user =>
                    React.createElement('div', { key: user.id, className: "flex items-center" },
                        React.createElement('input', {
                            id: `user-${user.id}`,
                            type: "checkbox",
                            checked: selectedUserIds.includes(user.id),
                            onChange: () => handleToggleUser(user.id),
                            className: "h-4 w-4 rounded border-gray-400 dark:border-gray-500 bg-slate-200 dark:bg-gray-700 text-blue-600 focus:ring-blue-500"
                        }),
                        React.createElement('label', { htmlFor: `user-${user.id}`, className: "ms-3 block text-sm font-medium text-slate-700 dark:text-gray-200" }, user.name)
                    )
                )
            )
        );
    };

    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
            React.createElement('div', {
                className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in",
                role: "dialog",
                'aria-modal': "true",
            },
                React.createElement('div', { className: "relative bg-white dark:bg-gray-900 text-slate-800 dark:text-gray-100 rounded-lg shadow-xl flex flex-col w-full max-w-md", onClick: (e) => e.stopPropagation() },
                    React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-slate-200 dark:border-gray-700" },
                        React.createElement('h5', { className: "text-lg font-bold" }, t('send_document')),
                        React.createElement('button', { type: "button", className: "text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': t('close'), onClick: onClose },
                            React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    ),
                    React.createElement('div', { className: "p-6 space-y-4" },
                        React.createElement('p', { className: "font-semibold" }, doc.name),
                        React.createElement('div', null,
                            React.createElement('label', { className: "text-base font-medium text-slate-700 dark:text-gray-300" }, t('select_recipients')),
                            React.createElement('div', { className: "mt-2 max-h-60 overflow-y-auto rounded-md bg-slate-100 dark:bg-gray-800 p-3" },
                                renderUserList()
                            )
                        )
                    ),
                    React.createElement('div', { className: "flex items-center justify-end p-4 border-t border-slate-200 dark:border-gray-700" },
                        React.createElement('button', {
                            onClick: handleSend,
                            disabled: selectedUserIds.length === 0,
                            className: "inline-flex items-center gap-2 px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed"
                        },
                            React.createElement(SendIcon, { className: "w-5 h-5" }),
                            t('send')
                        )
                    )
                )
            )
        )
    );
};

export default SendDocumentModal;