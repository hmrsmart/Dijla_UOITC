
import React, { useState, useEffect, useCallback } from 'react';
import { CheckIcon, CancelIcon } from './icons.js';
import { useLocalization } from '../contexts/LocalizationContext.js';

const OcrResultModal = ({ text, onClose }) => {
    const { t } = useLocalization();
    const [copyButtonText, setCopyButtonText] = useState(t('copy_text'));

    useEffect(() => {
        setCopyButtonText(t('copy_text'));
    }, [t]);

    const handleCopy = useCallback(() => {
        navigator.clipboard.writeText(text).then(() => {
            setCopyButtonText(t('copied'));
            setTimeout(() => setCopyButtonText(t('copy_text')), 2000);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            setCopyButtonText(t('copy_failed'));
            setTimeout(() => setCopyButtonText(t('copy_text')), 2000);
        });
    }, [text, t]);
    
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [onClose]);

    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
            React.createElement('div', { 
                className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in",
                tabIndex: "-1",
                role: "dialog",
                'aria-modal': "true",
            },
                React.createElement('div', { className: "relative bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 rounded-lg shadow-xl flex flex-col w-full max-w-3xl max-h-[90vh]", onClick: (e) => e.stopPropagation() },
                    React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-gray-200 dark:border-gray-700" },
                        React.createElement('h5', { className: "text-lg font-bold" }, t('ocr_modal_title')),
                        React.createElement('button', { type: "button", className: "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white", 'aria-label': t('close'), onClick: onClose },
                            React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    ),
                    React.createElement('div', { className: "p-4 overflow-y-auto" },
                         React.createElement('pre', 
                            { 
                                dir: "rtl",
                                className: "whitespace-pre-wrap break-words bg-white p-4 rounded-md text-black font-mono text-base text-right"
                            },
                            text
                        )
                    ),
                    React.createElement('div', { className: "flex items-center justify-end p-4 border-t border-gray-200 dark:border-gray-700" },
                         React.createElement('button',
                            {
                                onClick: handleCopy,
                                className: `inline-flex items-center gap-2 px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white transition-colors ${
                                    copyButtonText === t('copied')
                                    ? 'bg-green-600' 
                                    : 'bg-blue-600 hover:bg-blue-700'
                                }`
                            },
                            copyButtonText === t('copied') && React.createElement(CheckIcon, { className:"w-5 h-5" }),
                            copyButtonText
                        )
                    )
                )
            )
        )
    );
};

export default OcrResultModal;
