
import React, { useState, useEffect } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import { ArchiveBoxArrowDownIcon, TrashIcon } from './icons.js';

const ADMIN_EMAIL = "hmrsmartuoitc@gmail.com";

const AdminApp = () => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [activeTab, setActiveTab] = useState('features');
    const [settings, setSettings] = useState(null);
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (profile?.email === ADMIN_EMAIL) {
            fetchSettings();
            fetchUsers();
        } else {
            setIsLoading(false);
        }
    }, [profile]);

    const fetchSettings = async () => {
        try {
            const response = await fetch(`/api/admin/settings?adminEmail=${profile.email}`);
            if (response.ok) {
                const data = await response.json();
                setSettings(data);
            }
        } catch (error) {
            console.error("Failed to fetch settings", error);
        }
    };

    const fetchUsers = async () => {
        try {
            const response = await fetch('/api/users');
            if (response.ok) {
                const data = await response.json();
                setUsers(data);
            }
        } catch (error) {
            console.error("Failed to fetch users", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSettingChange = async (key, value) => {
        const newSettings = { ...settings, [key]: value };
        setSettings(newSettings); // Optimistic update
        try {
            await fetch('/api/admin/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adminEmail: profile.email, settings: newSettings })
            });
        } catch (error) {
            console.error("Failed to save settings", error);
            fetchSettings(); // Revert on error
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!window.confirm(t('admin_confirm_delete_user'))) return;
        try {
            const response = await fetch(`/api/admin/users/${userId}?adminEmail=${profile.email}`, { method: 'DELETE' });
            if (response.ok) {
                alert(t('admin_user_deleted'));
                fetchUsers();
            }
        } catch (error) {
            console.error("Failed to delete user", error);
        }
    };

    const handleDownloadDB = () => {
        window.location.href = '/api/download-all';
    };

    if (!profile || profile.email !== ADMIN_EMAIL) {
        return React.createElement('div', { className: "flex items-center justify-center h-full text-red-500" },
            "Access Denied"
        );
    }

    if (isLoading) return React.createElement('div', { className: "flex items-center justify-center h-full" }, React.createElement(Spinner, null));

    const tabs = [
        { id: 'features', label: t('admin_features') },
        { id: 'users', label: t('admin_users') },
        { id: 'database', label: t('admin_database') },
    ];

    const FeatureToggle = ({ label, settingKey }) => (
        React.createElement('div', { className: "flex items-center justify-between p-4 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-slate-200 dark:border-gray-700" },
            React.createElement('span', { className: "text-gray-700 dark:text-gray-200 font-medium" }, label),
            React.createElement('label', { className: "relative inline-flex items-center cursor-pointer" },
                React.createElement('input', {
                    type: "checkbox",
                    className: "sr-only peer",
                    checked: settings?.[settingKey] ?? true,
                    onChange: (e) => handleSettingChange(settingKey, e.target.checked)
                }),
                React.createElement('div', { className: "w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600" })
            )
        )
    );

    return (
        React.createElement('div', { className: "h-full bg-white dark:bg-slate-900 overflow-y-auto p-4 md:p-8" },
            React.createElement('div', { className: "max-w-4xl mx-auto" },
                React.createElement('h1', { className: "text-3xl font-bold text-slate-800 dark:text-white mb-6" }, t('admin_title')),
                
                React.createElement('div', { className: "flex space-x-2 mb-6 border-b border-gray-200 dark:border-gray-700" },
                    tabs.map(tab => (
                        React.createElement('button',
                            {
                                key: tab.id,
                                onClick: () => setActiveTab(tab.id),
                                className: `px-4 py-2 font-medium text-sm focus:outline-none transition-colors ${activeTab === tab.id ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`
                            },
                            tab.label
                        )
                    ))
                ),

                React.createElement('div', { className: "space-y-6" },
                    activeTab === 'features' && (
                        React.createElement('div', { className: "grid gap-4" },
                            React.createElement(FeatureToggle, { label: t('admin_enable_scanner'), settingKey: "enableScanner" }),
                            React.createElement(FeatureToggle, { label: t('admin_enable_generator'), settingKey: "enableGenerator" }),
                            React.createElement(FeatureToggle, { label: t('admin_enable_chatbot'), settingKey: "enableChatbot" }),
                            React.createElement(FeatureToggle, { label: t('admin_enable_workflows'), settingKey: "enableWorkflows" }),
                            React.createElement(FeatureToggle, { label: t('admin_enable_messaging'), settingKey: "enableMessaging" }),
                            React.createElement(FeatureToggle, { label: t('admin_enable_store'), settingKey: "enableStore" })
                        )
                    ),

                    activeTab === 'users' && (
                        React.createElement('div', { className: "bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-slate-200 dark:border-gray-700 overflow-hidden" },
                            React.createElement('ul', { className: "divide-y divide-gray-200 dark:divide-gray-700" },
                                users.map(user => (
                                    React.createElement('li', { key: user.id, className: "p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-750" },
                                        React.createElement('div', { className: "flex items-center gap-3" },
                                            React.createElement('img', { src: user.picture, alt: user.name, className: "w-10 h-10 rounded-full" }),
                                            React.createElement('div', null,
                                                React.createElement('p', { className: "text-sm font-medium text-gray-900 dark:text-white" }, user.name),
                                                React.createElement('p', { className: "text-sm text-gray-500 dark:text-gray-400" }, user.email || 'No Email Provided')
                                            )
                                        ),
                                        user.email !== ADMIN_EMAIL && (
                                            React.createElement('button',
                                                {
                                                    onClick: () => handleDeleteUser(user.id),
                                                    className: "p-2 text-red-600 hover:bg-red-100 dark:hover:bg-red-900 rounded-full",
                                                    title: t('admin_delete_user')
                                                },
                                                React.createElement(TrashIcon, { className: "w-5 h-5" })
                                            )
                                        )
                                    )
                                ))
                            )
                        )
                    ),

                    activeTab === 'database' && (
                        React.createElement('div', { className: "bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-slate-200 dark:border-gray-700" },
                            React.createElement('h3', { className: "text-lg font-medium text-gray-900 dark:text-white mb-4" }, t('admin_database')),
                            React.createElement('button',
                                {
                                    onClick: handleDownloadDB,
                                    className: "inline-flex items-center gap-2 px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700"
                                },
                                React.createElement(ArchiveBoxArrowDownIcon, { className: "w-5 h-5" }),
                                t('admin_download_db')
                            )
                        )
                    )
                )
            )
        )
    );
};

export default AdminApp;