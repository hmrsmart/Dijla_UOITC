import React, { useState, useEffect } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import { ArrowLeftIcon } from './icons.js';

const NewChatView = ({ onChatStarted, onBack }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchUsers = async () => {
            if (!profile) return;
            setIsLoading(true);
            try {
                const response = await fetch('/api/users');
                if (!response.ok) throw new Error('Failed to fetch users');
                const allUsers = await response.json();
                setUsers(allUsers.filter(u => u.id !== profile.id));
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchUsers();
    }, [profile]);

    const handleUserClick = async (participantId) => {
        if (!profile) return;
        try {
            const response = await fetch('/api/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    creatorId: profile.id,
                    participantId,
                }),
            });
            if (!response.ok) throw new Error('Failed to create or find conversation');
            const conversation = await response.json();
            onChatStarted(conversation);
        } catch (error) {
            console.error(error);
        }
    };

    return (
        React.createElement('div', { className: 'h-full bg-white dark:bg-slate-800 flex flex-col' },
            React.createElement('div', { className: "flex items-center p-4 border-b border-slate-200 dark:border-slate-700" },
                React.createElement('button', { onClick: onBack, className: 'p-2 mr-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700' },
                    React.createElement(ArrowLeftIcon, { className: 'w-6 h-6' })
                ),
                React.createElement('h2', { className: "text-xl font-bold" }, t('new_chat'))
            ),
            React.createElement('div', { className: 'flex-grow overflow-y-auto' },
                isLoading ? (
                    React.createElement('div', { className: "flex-grow flex items-center justify-center h-full" }, React.createElement(Spinner, null))
                ) : (
                    users.map(user => (
                        React.createElement('button', {
                            key: user.id,
                            onClick: () => handleUserClick(user.id),
                            className: 'w-full text-left flex items-center p-3 gap-3 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors'
                        },
                            React.createElement('img', {
                                src: user.picture,
                                alt: user.name,
                                className: 'w-10 h-10 rounded-full'
                            }),
                            React.createElement('h3', { className: 'font-semibold' }, user.name)
                        )
                    ))
                )
            )
        )
    );
};

export default NewChatView;