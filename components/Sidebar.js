
import React from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { HomeIcon, ScannerIcon, GeneratorIcon, WorkflowIcon, GalleryIcon, MessageIcon, CogIcon, UsersIcon } from './icons.js';

const NavItem = ({ icon: Icon, label, isActive, onClick }) => {
    return (
        React.createElement('div', { className: "relative group" },
            React.createElement('button', {
                onClick: onClick,
                className: `p-3 rounded-xl transition-colors ${isActive ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200'}`
            },
                React.createElement(Icon, { className: "w-6 h-6" })
            ),
            React.createElement('div', { className: "absolute left-full ml-4 px-2 py-1 bg-slate-700 text-white text-sm rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none" },
                label
            )
        )
    );
};

const ADMIN_EMAIL = "hmrsmartuoitc@gmail.com";

const Sidebar = ({ activeApp, setActiveApp, onGalleryClick }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();

    const menuItems = [
        { id: 'home', label: t('home'), icon: HomeIcon, action: () => setActiveApp('home') },
        { id: 'scanner', label: t('app_scanner_title'), icon: ScannerIcon, action: () => setActiveApp('scanner') },
        { id: 'generator', label: t('app_generator_title'), icon: GeneratorIcon, action: () => setActiveApp('generator') },
        { id: 'workflow', label: t('app_workflows_title'), icon: WorkflowIcon, action: () => setActiveApp('workflow') },
        { id: 'employees', label: t('app_employees_title'), icon: UsersIcon, action: () => setActiveApp('employees') },
        { id: 'gallery', label: t('gallery_title'), icon: GalleryIcon, action: onGalleryClick },
        { id: 'messaging', label: t('conversations'), icon: MessageIcon, action: () => setActiveApp('messaging') },
    ];
    
    if (profile?.email === ADMIN_EMAIL) {
        menuItems.push({ id: 'admin', label: t('admin_title'), icon: CogIcon, action: () => setActiveApp('admin') });
    }
    
    return (
        React.createElement('aside', { className: "hidden md:flex flex-col items-center w-20 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 py-4 space-y-4" },
            menuItems.map(item =>
                React.createElement(NavItem, {
                    key: item.id,
                    icon: item.icon,
                    label: item.label,
                    isActive: activeApp === item.id,
                    onClick: item.action
                })
            )
        )
    );
};

export default Sidebar;
