
import React, { useState, useEffect, useRef } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { CancelIcon, PlusIcon, TrashIcon, Bars3Icon } from './icons.js';
import Spinner from './Spinner.js';

const WorkflowEditorModal = ({ workflow, onClose, onSave }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [name, setName] = useState('');
    const [steps, setSteps] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const dragItem = useRef();
    const dragOverItem = useRef();

    useEffect(() => {
        if (workflow) {
            setName(workflow.name);
            setSteps(workflow.steps.map(s => ({ ...s, key: s.id || Math.random() }))); // Use existing id or generate a temporary key
        } else {
            setName('');
            setSteps([{ key: Math.random(), name: '', assigneeIds: [] }]);
        }
    }, [workflow]);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await fetch('/api/users');
                const users = await response.json();
                setAllUsers(users.filter(u => u.id !== profile?.id)); // Exclude self
            } catch (error) {
                console.error("Failed to fetch users:", error);
            }
        };
        fetchUsers();
    }, [profile]);

    const handleAddStep = () => {
        setSteps(prev => [...prev, { key: Math.random(), name: '', assigneeIds: [] }]);
    };

    const handleRemoveStep = (key) => {
        setSteps(prev => prev.filter(step => step.key !== key));
    };

    const handleStepChange = (key, field, value) => {
        setSteps(prev => prev.map(step =>
            step.key === key ? { ...step, [field]: value } : step
        ));
    };

    const handleSave = async () => {
        setIsSaving(true);
        const stepsToSave = steps.map(({ key, ...rest }) => rest);
        const payload = { name, steps: stepsToSave };
        const url = workflow ? `/api/workflows/${workflow.id}` : '/api/workflows';
        const method = workflow ? 'PUT' : 'POST';

        try {
            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!response.ok) throw new Error('Failed to save workflow');
            onSave();
        } catch (error) {
            console.error("Save failed:", error);
            alert('Error: Could not save workflow.');
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleDragStart = (e, position) => {
        dragItem.current = position;
        e.target.classList.add('ghost');
    };

    const handleDragEnter = (e, position) => {
        dragOverItem.current = position;
    };
    
    const handleDragEnd = (e) => {
        e.target.classList.remove('ghost');
        const newList = [...steps];
        const dragItemContent = newList[dragItem.current];
        newList.splice(dragItem.current, 1);
        newList.splice(dragOverItem.current, 0, dragItemContent);
        dragItem.current = null;
        dragOverItem.current = null;
        setSteps(newList);
    };

    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
            React.createElement('div', {
                className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in",
                role: "dialog", 'aria-modal': "true"
            },
                React.createElement('div', { className: "relative bg-white dark:bg-gray-900 text-slate-800 dark:text-gray-100 rounded-lg shadow-xl flex flex-col w-full max-w-2xl max-h-[90vh]", onClick: e => e.stopPropagation() },
                    React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-slate-200 dark:border-gray-700" },
                        React.createElement('h5', { className: "text-lg font-bold" }, workflow ? t('edit_workflow') : t('create_workflow')),
                        React.createElement('button', { type: "button", className: "text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': t('close'), onClick: onClose },
                            React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    ),
                    React.createElement('div', { className: "p-6 space-y-6 overflow-y-auto" },
                        React.createElement('div', null,
                            React.createElement('label', { htmlFor: "workflow-name", className: "block text-sm font-medium text-slate-600 dark:text-gray-300" }, t('workflow_name_label')),
                            React.createElement('input', {
                                type: "text", id: "workflow-name",
                                value: name, onChange: e => setName(e.target.value),
                                placeholder: t('workflow_name_placeholder'),
                                className: "mt-1 block w-full rounded-md border-slate-300 dark:border-gray-600 bg-white text-black shadow-sm focus:border-blue-500 focus:ring-blue-500"
                            })
                        ),
                        React.createElement('div', { className: "space-y-4" },
                            React.createElement('h3', { className: "text-md font-medium text-slate-600 dark:text-gray-300" }, t('workflow_steps_label')),
                            steps.map((step, index) => (
                                React.createElement('div', {
                                    key: step.key,
                                    className: "bg-white dark:bg-gray-800 p-4 rounded-lg border border-slate-200 dark:border-gray-700 flex gap-4 items-start shadow-sm",
                                    draggable: true,
                                    onDragStart: (e) => handleDragStart(e, index),
                                    onDragEnter: (e) => handleDragEnter(e, index),
                                    onDragEnd: handleDragEnd,
                                    onDragOver: (e) => e.preventDefault()
                                },
                                    React.createElement('div', { className: "pt-2 cursor-move text-slate-400 dark:text-gray-500" },
                                        React.createElement(Bars3Icon, { className: "w-6 h-6" })
                                    ),
                                    React.createElement('div', { className: "flex-grow space-y-3" },
                                        React.createElement('div', null,
                                            React.createElement('label', { className: "block text-xs font-medium text-slate-500 dark:text-gray-400" }, t('step_name_label')),
                                            React.createElement('input', {
                                                type: "text", value: step.name,
                                                onChange: e => handleStepChange(step.key, 'name', e.target.value),
                                                placeholder: t('step_name_placeholder'),
                                                className: "mt-1 block w-full text-sm rounded-md border-slate-300 dark:border-gray-600 bg-white text-black shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                            })
                                        ),
                                        React.createElement('div', null,
                                            React.createElement('label', { className: "block text-xs font-medium text-slate-500 dark:text-gray-400" }, t('assignees_label')),
                                            React.createElement('select', {
                                                multiple: true,
                                                value: step.assigneeIds,
                                                onChange: e => handleStepChange(step.key, 'assigneeIds', Array.from(e.target.selectedOptions, option => option.value)),
                                                className: "mt-1 block w-full text-sm rounded-md border-slate-300 dark:border-gray-600 bg-white text-black shadow-sm focus:border-blue-500 focus:ring-blue-500 h-24"
                                            },
                                                allUsers.map(user =>
                                                    React.createElement('option', { key: user.id, value: user.id }, user.name)
                                                )
                                            )
                                        )
                                    ),
                                    steps.length > 1 && React.createElement('button', { onClick: () => handleRemoveStep(step.key), className: "p-1 rounded-full text-slate-500 dark:text-gray-500 hover:text-red-500 hover:bg-slate-200 dark:hover:bg-gray-700" },
                                        React.createElement(TrashIcon, { className: "w-5 h-5" })
                                    )
                                )
                            )),
                            React.createElement('button', { onClick: handleAddStep, className: "flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md text-slate-800 dark:text-white bg-slate-200 dark:bg-gray-700 hover:bg-slate-300 dark:hover:bg-gray-600" },
                                React.createElement(PlusIcon, { className: "w-5 h-5" }),
                                t('add_step')
                            )
                        )
                    ),
                    React.createElement('div', { className: "flex items-center justify-end p-4 border-t border-slate-200 dark:border-gray-700" },
                        React.createElement('button', {
                            onClick: handleSave, disabled: isSaving || !name || steps.some(s => !s.name || s.assigneeIds.length === 0),
                            className: "inline-flex items-center gap-2 px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed"
                        },
                            isSaving && React.createElement(Spinner, null),
                            isSaving ? t('saving') : t('save_workflow')
                        )
                    )
                )
            )
        )
    );
};

export default WorkflowEditorModal;