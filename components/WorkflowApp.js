
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import { WorkflowIcon, PlusIcon, PencilIcon, TrashIcon } from './icons.js';
import WorkflowEditorModal from './WorkflowEditorModal.js';

const WorkflowApp = () => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [workflows, setWorkflows] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [editingWorkflow, setEditingWorkflow] = useState(null);

    const fetchWorkflows = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await fetch('/api/workflows');
            if (!response.ok) throw new Error('Failed to fetch workflows');
            const data = await response.json();
            // Filter out ad-hoc workflows as they shouldn't be managed here
            setWorkflows(data.filter(w => !w.isAdHoc));
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (profile) {
            fetchWorkflows();
        } else {
            setIsLoading(false);
        }
    }, [profile, fetchWorkflows]);

    const handleCreateNew = () => {
        setEditingWorkflow(null);
        setIsEditorOpen(true);
    };

    const handleEdit = (workflow) => {
        setEditingWorkflow(workflow);
        setIsEditorOpen(true);
    };

    const handleDelete = async (workflow) => {
        if (window.confirm(t('confirm_delete_workflow').replace('{workflowName}', workflow.name))) {
            try {
                const response = await fetch(`/api/workflows/${workflow.id}`, { method: 'DELETE' });
                if (!response.ok) throw new Error('Failed to delete workflow');
                fetchWorkflows();
            } catch (error) {
                console.error("Delete failed", error);
                alert('Error: Could not delete the workflow.');
            }
        }
    };

    const handleSave = () => {
        setIsEditorOpen(false);
        setEditingWorkflow(null);
        fetchWorkflows();
    };

    const renderContent = () => {
        if (!profile) {
            return (
                React.createElement('div', { className: "text-center text-slate-500 dark:text-gray-400" },
                    React.createElement('p', null, "Please log in to manage workflows.")
                )
            );
        }
        if (isLoading) return React.createElement(Spinner, null);
        if (workflows.length === 0) {
            return (
                React.createElement('div', { className: "text-center text-slate-400 dark:text-gray-500 py-10" },
                    React.createElement(WorkflowIcon, { className: "mx-auto mb-4 w-20 h-20" }),
                    React.createElement('h3', { className: "text-lg font-semibold text-slate-700 dark:text-gray-200" }, t('no_workflows_title')),
                    React.createElement('p', { className: "text-sm" }, t('no_workflows_desc'))
                )
            );
        }
        return (
            React.createElement('ul', { className: "space-y-4" },
                workflows.map(wf => (
                    React.createElement('li', { key: wf.id, className: "bg-white dark:bg-gray-800 rounded-lg p-4 flex items-center justify-between border border-slate-200 dark:border-gray-700 shadow-sm" },
                        React.createElement('div', null,
                            React.createElement('h3', { className: "font-bold text-lg text-slate-800 dark:text-white" }, wf.name),
                            React.createElement('p', { className: "text-sm text-slate-500 dark:text-gray-400" }, `${wf.steps.length} Steps`)
                        ),
                        React.createElement('div', { className: "flex items-center gap-2" },
                            React.createElement('button', { onClick: () => handleEdit(wf), className: "p-2 rounded-full hover:bg-slate-100 dark:hover:bg-gray-700", title: t('edit_workflow') },
                                React.createElement(PencilIcon, { className: "w-5 h-5" })
                            ),
                            React.createElement('button', { onClick: () => handleDelete(wf), className: "p-2 rounded-full text-red-500 hover:bg-red-100 dark:hover:bg-red-500 dark:hover:text-white", title: t('delete_workflow') },
                                React.createElement(TrashIcon, { className: "w-5 h-5" })
                            )
                        )
                    )
                ))
            )
        );
    };

    return (
        React.createElement('div', { id: "workflow-scroll-container", className: "flex-grow overflow-y-auto bg-white dark:bg-slate-900" },
            React.createElement('div', { className: "container mx-auto px-4 py-8" },
                React.createElement('div', { className: "flex justify-between items-center mb-6" },
                    React.createElement('div', null,
                        React.createElement('h1', { className: "text-3xl font-bold text-slate-800 dark:text-white" }, t('workflows_title')),
                        React.createElement('p', { className: "text-slate-500 dark:text-gray-400 mt-1" }, t('workflows_desc'))
                    ),
                    profile && React.createElement('button', { onClick: handleCreateNew, className: "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700" },
                        React.createElement(PlusIcon, { className: "w-5 h-5" }),
                        t('create_workflow')
                    )
                ),
                renderContent()
            ),
            isEditorOpen && React.createElement(WorkflowEditorModal, {
                workflow: editingWorkflow,
                onClose: () => setIsEditorOpen(false),
                onSave: handleSave
            })
        )
    );
};

export default WorkflowApp;