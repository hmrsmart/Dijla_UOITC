import React, { useState, useEffect } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { CheckCircleIcon, ClockIcon, EllipsisVerticalIcon, XCircleIcon } from './icons.js';

const WorkflowTimeline = ({ doc }) => {
    const { t } = useLocalization();
    const [workflow, setWorkflow] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchWorkflow = async () => {
            if (!doc.workflowTemplateId) return;
            setIsLoading(true);
            try {
                const response = await fetch('/api/workflows');
                if (!response.ok) throw new Error('Failed to fetch workflows');
                const workflows = await response.json();
                const wf = workflows.find(w => w.id === doc.workflowTemplateId);
                setWorkflow(wf);
            } catch (error) {
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchWorkflow();
    }, [doc.workflowTemplateId]);

    if (isLoading || !workflow) {
        return React.createElement('div', { className: "mt-6" },
            React.createElement('h4', { className: "text-lg font-semibold" }, t('workflow_status')),
            React.createElement('p', { className: "text-sm text-slate-500 dark:text-gray-400" }, "Loading workflow details...")
        );
    }

    const completedStepIds = doc.history
        .filter(h => h.action === 'step_completed')
        .map(h => workflow.steps.find(s => s.name === h.details.stepName)?.id);

    return (
        React.createElement('div', { className: "mt-6" },
            React.createElement('h4', { className: "text-lg font-semibold" }, t('workflow_status')),
            React.createElement('ol', { className: "relative border-s border-slate-200 dark:border-gray-700 mt-4" },
                workflow.steps.map(step => {
                    const isCompleted = completedStepIds.includes(step.id);
                    const isCurrent = doc.currentStepId === step.id;
                    const isRejected = doc.status === 'Rejected' && !isCompleted;

                    let Icon, iconColor;
                    if (isCompleted) {
                        Icon = CheckCircleIcon;
                        iconColor = 'text-green-500 bg-green-100 dark:bg-green-900';
                    } else if (isCurrent) {
                        Icon = ClockIcon;
                        iconColor = 'text-blue-500 dark:text-blue-400 bg-blue-100 dark:bg-blue-900';
                    } else if (isRejected) {
                        Icon = XCircleIcon;
                        iconColor = 'text-red-500 dark:text-red-400 bg-red-100 dark:bg-red-900';
                    } else {
                        Icon = EllipsisVerticalIcon;
                        iconColor = 'text-slate-500 dark:text-gray-400 bg-slate-100 dark:bg-gray-700';
                    }
                    
                    const historyEvent = doc.history.find(h => h.details?.stepName === step.name);

                    return (
                        React.createElement('li', { key: step.id, className: "mb-6 ms-6" },
                            React.createElement('span', { className: `absolute flex items-center justify-center w-6 h-6 rounded-full -start-3 ring-8 ring-white dark:ring-gray-900 ${iconColor}` },
                                React.createElement(Icon, { className: "w-4 h-4" })
                            ),
                            React.createElement('h3', { className: `font-semibold ${isCurrent ? 'text-slate-800 dark:text-white' : 'text-slate-600 dark:text-gray-300'}` }, step.name),
                            historyEvent && (
                                React.createElement('time', { className: "block mb-2 text-xs font-normal leading-none text-slate-400 dark:text-gray-500" },
                                    new Date(historyEvent.timestamp).toLocaleString()
                                )
                            ),
                            historyEvent?.action === 'step_completed' && (
                                React.createElement('p', { className: "text-sm text-slate-500 dark:text-gray-400" }, `Approved by ${historyEvent.userName}`)
                            ),
                             historyEvent?.action === 'step_rejected' && (
                                React.createElement('p', { className: "text-sm text-red-500 dark:text-red-400" }, `Rejected by ${historyEvent.userName}: ${historyEvent.details.comment}`)
                            )
                        )
                    );
                })
            )
        )
    );
};

export default WorkflowTimeline;