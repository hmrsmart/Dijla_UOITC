import React from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { HomeIcon, ScannerIcon, GalleryIcon, MessageIcon } from './icons.js';

const BottomNavBar = ({ activeApp, setActiveApp, onGalleryClick }) => {
    const { t } = useLocalization();
    
    const menuItems = [
        { id: 'home', label: t('home'), icon: HomeIcon, action: () => setActiveApp('home') },
        { id: 'scanner', label: t('app_scanner_title'), icon: ScannerIcon, action: () => setActiveApp('scanner') },
        { id: 'gallery', label: t('gallery_title'), icon: GalleryIcon, action: onGalleryClick },
        { id: 'messaging', label: t('conversations'), icon: MessageIcon, action: () => setActiveApp('messaging') },
    ];

    return (
        React.createElement('nav', { className: "md:hidden bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex justify-around" },
            menuItems.map(item => {
                const isActive = activeApp === item.id;
                return (
                    React.createElement('button', {
                        key: item.id,
                        onClick: item.action,
                        className: `flex flex-col items-center justify-center p-2 w-full transition-colors ${isActive ? 'text-blue-500 dark:text-blue-400' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`
                    },
                        React.createElement(item.icon, { className: "w-6 h-6" }),
                        React.createElement('span', { className: "text-xs mt-1" }, item.label)
                    )
                )
            })
        )
    );
};

export default BottomNavBar;