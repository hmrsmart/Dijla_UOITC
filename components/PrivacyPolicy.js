
import React from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { ArrowLeftIcon } from './icons.js';

const PrivacyPolicy = ({ onBack }) => {
    const { t } = useLocalization();
    const currentDate = new Date().toLocaleDateString();

    return (
        React.createElement('div', { className: "flex flex-col h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 animate-fade-in" },
            React.createElement('div', { className: "p-4 border-b border-slate-200 dark:border-slate-700 flex items-center gap-4" },
                React.createElement('button', { onClick: onBack, className: "p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800" },
                    React.createElement(ArrowLeftIcon, { className: "w-6 h-6" })
                ),
                React.createElement('h1', { className: "text-xl font-bold" }, t('privacy_policy_title'))
            ),
            React.createElement('div', { className: "flex-grow overflow-y-auto p-6 max-w-4xl mx-auto" },
                React.createElement('h2', { className: "text-2xl font-bold mb-4" }, t('privacy_policy_header')),
                React.createElement('p', { className: "mb-4" }, t('privacy_policy_last_updated').replace('{date}', currentDate)),
                
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_intro')
                ),

                React.createElement('h3', { className: "text-xl font-semibold mb-2" }, t('privacy_policy_section1_title')),
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_section1_body')
                ),

                React.createElement('h3', { className: "text-xl font-semibold mb-2" }, t('privacy_policy_section2_title')),
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_section2_body')
                ),

                React.createElement('h3', { className: "text-xl font-semibold mb-2" }, t('privacy_policy_section3_title')),
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_section3_body')
                ),

                React.createElement('h3', { className: "text-xl font-semibold mb-2" }, t('privacy_policy_section4_title')),
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_section4_body')
                ),

                React.createElement('h3', { className: "text-xl font-semibold mb-2" }, t('privacy_policy_section5_title')),
                React.createElement('p', { className: "mb-4" },
                    t('privacy_policy_section5_body')
                )
            )
        )
    );
};

export default PrivacyPolicy;