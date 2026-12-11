
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import Spinner from './Spinner.js';
import { CancelIcon } from './icons.js';

const SelectWorkflowModal = ({ onClose, onSelect }) => {
    const { t } = useLocalization();
    const [workflows, setWorkflows] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchWorkflows = async () => {
            setIsLoading(true);
            try {
                const response = await fetch('/api/workflows');
                if (!response.ok) throw new Error('Failed to fetch workflows');
                const data = await response.json();
                setWorkflows(data.filter(w => !w.isAdHoc));
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchWorkflows();
    }, []);

    const renderContent = () => {
        if (isLoading) return React.createElement('div', { className: "h-48 flex items-center justify-center" }, React.createElement(Spinner, null));
        if (workflows.length === 0) {
            return React.createElement('p', { className: "text-slate-500 dark:text-gray-400 text-center" }, t('no_workflows_available'));
        }
        return (
            React.createElement('ul', { className: "space-y-2" },
                workflows.map(wf => (
                    React.createElement('li', { key: wf.id },
                        React.createElement('button', {
                            onClick: () => onSelect(wf.id),
                            className: "w-full text-left bg-slate-100 dark:bg-gray-800 p-3 rounded-lg hover:bg-slate-200 dark:hover:bg-gray-700"
                        },
                            React.createElement('h3', { className: "font-semibold" }, wf.name),
                            React.createElement('p', { className: "text-xs text-slate-500 dark:text-gray-400" }, `${wf.steps.length} Steps`)
                        )
                    )
                ))
            )
        );
    };

    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
            React.createElement('div', {
                className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in",
                role: "dialog", 'aria-modal': "true"
            },
                React.createElement('div', { className: "relative bg-white dark:bg-gray-900 text-slate-800 dark:text-gray-100 rounded-lg shadow-xl flex flex-col w-full max-w-md max-h-[90vh]", onClick: e => e.stopPropagation() },
                    React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-slate-200 dark:border-gray-700" },
                        React.createElement('h5', { className: "text-lg font-bold" }, t('select_workflow_title')),
                        React.createElement('button', { type: "button", className: "text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': t('close'), onClick: onClose },
                            React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    ),
                    React.createElement('div', { className: "p-6 overflow-y-auto" },
                        React.createElement('p', { className: "text-sm text-slate-500 dark:text-gray-400 mb-4" }, t('select_workflow_desc')),
                        renderContent()
                    )
                )
            )
        )
    );
};

export default SelectWorkflowModal;
