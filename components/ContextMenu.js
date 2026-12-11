
import React, { useEffect, useRef } from 'react';

const ContextMenu = ({ x, y, options, onClose }) => {
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                onClose();
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [onClose]);

    // Boundary detection
    const style = {
        top: y,
        left: x,
        position: 'fixed',
        zIndex: 1000,
    };

    useEffect(() => {
        if (menuRef.current) {
            const rect = menuRef.current.getBoundingClientRect();
            const winWidth = window.innerWidth;
            const winHeight = window.innerHeight;

            if (x + rect.width > winWidth) {
                menuRef.current.style.left = `${winWidth - rect.width - 5}px`;
            }
            if (y + rect.height > winHeight) {
                menuRef.current.style.top = `${winHeight - rect.height - 5}px`;
            }
        }
    }, [x, y]);

    return (
        React.createElement('div', {
            ref: menuRef,
            style: style,
            className: "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl py-1 min-w-[160px] animate-fade-in"
        },
            options.map((opt, idx) => (
                opt.divider ? 
                React.createElement('div', { key: idx, className: "my-1 border-t border-slate-100 dark:border-slate-700" }) :
                React.createElement('button', {
                    key: idx,
                    onClick: (e) => {
                        e.stopPropagation();
                        opt.action();
                        onClose();
                    },
                    className: `w-full flex items-center gap-3 px-4 py-2 text-sm text-left transition-colors ${opt.danger ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'}`
                },
                    opt.icon && React.createElement(opt.icon, { className: "w-4 h-4" }),
                    React.createElement('span', null, opt.label)
                )
            ))
        )
    );
};

export default ContextMenu;
