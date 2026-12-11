
import React from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { ScannerIcon, GeneratorIcon, WorkflowIcon, GalleryIcon, MessageIcon, GoogleIcon, UsersIcon } from './icons.js';

const HomePage = ({ onNavigate, onGalleryClick }) => {
    const { t } = useLocalization();
    const { profile, login, isGoogleAuthAvailable } = useAuth();

    const services = [
        {
            id: 'scanner',
            title: t('home_feature_scanner_title'),
            description: t('home_feature_scanner_desc'),
            icon: ScannerIcon,
            action: () => onNavigate('scanner'),
            color: 'bg-gradient-to-br from-sky-400 to-indigo-600',
            iconColor: 'text-white'
        },
        {
            id: 'generator',
            title: t('home_feature_generator_title'),
            description: t('home_feature_generator_desc'),
            icon: GeneratorIcon,
            action: () => onNavigate('generator'),
            color: 'bg-gradient-to-br from-purple-400 to-violet-600',
            iconColor: 'text-white'
        },
        {
            id: 'workflow',
            title: t('home_feature_workflow_title'),
            description: t('home_feature_workflow_desc'),
            icon: WorkflowIcon,
            action: () => onNavigate('workflow'),
            color: 'bg-gradient-to-br from-green-500 to-green-700',
            iconColor: 'text-white'
        },
        {
            id: 'employees',
            title: t('app_employees_title'),
            description: t('employees_subheader'),
            icon: UsersIcon,
            action: () => onNavigate('employees'),
            color: 'bg-gradient-to-br from-blue-500 to-blue-700',
            iconColor: 'text-white'
        },
        {
            id: 'store',
            title: t('home_feature_store_title'),
            description: t('home_feature_store_desc'),
            icon: GalleryIcon,
            action: onGalleryClick,
            color: 'bg-gradient-to-br from-amber-400 to-orange-500',
            iconColor: 'text-white'
        },
        {
            id: 'messaging',
            title: t('home_feature_messaging_title'),
            description: t('home_feature_messaging_desc'),
            icon: MessageIcon,
            action: () => onNavigate('messaging'),
            color: 'bg-gradient-to-br from-pink-500 to-pink-700',
            iconColor: 'text-white'
        }
    ];

    return (
        React.createElement('div', { className: "flex-grow bg-white dark:bg-slate-900 flex flex-col" },
            React.createElement('div', { className: "container mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow" },
                React.createElement('div', { className: "text-center mb-12" },
                    React.createElement('h1', { className: "text-4xl md:text-5xl font-bold text-slate-900 dark:text-white" }, t('home_welcome')),
                    React.createElement('p', { className: "text-lg text-slate-600 dark:text-slate-400 mt-4 max-w-2xl mx-auto" }, t('home_subtitle'))
                ),
                
                !profile ? (
                    React.createElement('div', { className: "flex flex-col items-center justify-center mt-10 animate-fade-in" },
                        React.createElement('p', { className: "text-lg mb-6 text-center text-slate-700 dark:text-slate-300 font-medium" }, t('home_login_prompt')),
                        React.createElement('button', { 
                            onClick: () => login(), 
                            className: `flex items-center gap-3 px-8 py-4 rounded-lg text-lg font-bold shadow-md transition-transform hover:scale-105 ${isGoogleAuthAvailable ? 'text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 dark:text-white dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700' : 'text-slate-500 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-not-allowed'}`,
                            disabled: !isGoogleAuthAvailable,
                            title: !isGoogleAuthAvailable ? t('google_auth_unavailable') : ""
                        },
                            React.createElement(GoogleIcon, { className: "w-6 h-6" }),
                            React.createElement('span', null, t('sign_in_button'))
                        )
                    )
                ) : (
                    React.createElement('div', { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 animate-fade-in" },
                        services.map(service => (
                            React.createElement('div', {
                                key: service.id,
                                onClick: service.action,
                                className: "bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg cursor-pointer transform hover:-translate-y-1 transition-transform duration-300 flex flex-col items-start border border-slate-100 dark:border-slate-700"
                            },
                                React.createElement('div', { className: `p-3 rounded-full ${service.color} mb-4` },
                                    React.createElement(service.icon, { className: `w-8 h-8 ${service.iconColor}` })
                                ),
                                React.createElement('h2', { className: "text-xl font-bold mb-2 text-slate-900 dark:text-white" }, service.title),
                                React.createElement('p', { className: "text-slate-500 dark:text-slate-400 text-sm flex-grow" }, service.description)
                            )
                        ))
                    )
                )
            ),
            React.createElement('footer', { className: "mt-auto py-6 border-t border-slate-200 dark:border-slate-700 text-center" },
                React.createElement('button', {
                    onClick: () => onNavigate('privacy'),
                    className: "text-sm text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 underline"
                }, t('privacy_policy_title'))
            )
        )
    );
};

export default HomePage;
