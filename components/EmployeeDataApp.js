
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import Spinner from './Spinner.js';
import { SearchIcon, DownloadIcon, FilterIcon, UsersIcon, PencilIcon, SendIcon } from './icons.js';
import ContextMenu from './ContextMenu.js';

const EmployeeDataApp = ({ initialTask, onTaskConsumed }) => {
    const { t, language } = useLocalization();
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({ 
        search: '', 
        department: '', 
        position: '',
        minSalary: '',
        maxSalary: '',
        minHireDate: '',
        maxHireDate: '',
        sortBy: 'name',
        sortOrder: 'ASC'
    });
    const [filterOptions, setFilterOptions] = useState({ departments: [], positions: [] });
    const [isLoading, setIsLoading] = useState(true);
    const [contextMenu, setContextMenu] = useState(null);

    const fetchEmployees = useCallback(async () => {
        setIsLoading(true);
        try {
            const queryParams = new URLSearchParams(filters).toString();
            const response = await fetch(`/api/employees?${queryParams}`);
            if (!response.ok) throw new Error('Failed to fetch employee data');
            const data = await response.json();
            setEmployees(data);
        } catch (error) { console.error(error); } finally { setIsLoading(false); }
    }, [filters]);

    useEffect(() => {
        const fetchFilterOptions = async () => {
            try {
                const response = await fetch('/api/employees/filters');
                if (response.ok) {
                    const data = await response.json();
                    setFilterOptions(data);
                }
            } catch (e) { console.error(e); }
        };
        fetchFilterOptions();
    }, []);

    useEffect(() => {
        const timer = setTimeout(fetchEmployees, 300);
        return () => clearTimeout(timer);
    }, [fetchEmployees]);

    useEffect(() => {
        if (initialTask) {
            if (typeof initialTask === 'object') {
                // Handle structured SQL Agent query
                setFilters(prev => ({
                    ...prev,
                    search: initialTask.name || '',
                    department: initialTask.department || '',
                    position: initialTask.position || '',
                    minSalary: initialTask.min_salary || '',
                    maxSalary: initialTask.max_salary || '',
                    minHireDate: initialTask.min_hire_date || '',
                    maxHireDate: initialTask.max_hire_date || '',
                    sortBy: initialTask.sort_by || 'name',
                    sortOrder: initialTask.sort_order || 'ASC'
                }));
            } else {
                // Fallback to simple search
                setFilters(prev => ({ ...prev, search: initialTask }));
            }
            onTaskConsumed();
        }
    }, [initialTask, onTaskConsumed]);

    const handleExportCSV = () => {
        if (employees.length === 0) return;
        const headers = [t('table_name'), t('table_dept'), t('table_position'), t('table_email'), t('table_hire_date'), t('table_salary')];
        const csvContent = [headers.join(','), ...employees.map(emp => [`"${emp.name}"`, `"${emp.department}"`, `"${emp.position}"`, emp.email, emp.hire_date, emp.salary].join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `employees_${new Date().toISOString().slice(0,10)}.csv`);
        link.style.visibility = 'hidden'; document.body.appendChild(link);
        link.click(); document.body.removeChild(link);
    };

    const handleRowContextMenu = (e, emp) => {
        e.preventDefault();
        const options = [
            { label: t('edit_record'), icon: PencilIcon, action: () => alert(`Editing record for: ${emp.name}`) },
            { label: t('send_message'), icon: SendIcon, action: () => alert(`Sending message to: ${emp.email}`) },
            { divider: true },
            { label: t('properties'), icon: UsersIcon, action: () => alert(`Record ID: ${emp.id}\nJoined: ${new Date(emp.hire_date).toDateString()}`) }
        ];
        setContextMenu({ x: e.clientX, y: e.clientY, options });
    };

    const hasAdvancedFilters = filters.minSalary || filters.maxSalary || filters.minHireDate || filters.maxHireDate;

    return (
        React.createElement('div', { className: "flex-grow flex flex-col bg-white dark:bg-slate-900 p-4 md:p-8 overflow-hidden" },
            React.createElement('div', { className: "max-w-7xl mx-auto w-full flex flex-col h-full" },
                React.createElement('div', { className: "flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8" },
                    React.createElement('div', null,
                        React.createElement('h1', { className: "text-3xl font-bold text-slate-800 dark:text-white flex items-center gap-3" }, React.createElement(UsersIcon, { className: "w-8 h-8 text-blue-600" }), t('employees_header')),
                        React.createElement('p', { className: "text-slate-500 dark:text-slate-400 mt-1" }, t('employees_subheader'))
                    ),
                    React.createElement('button', { onClick: handleExportCSV, disabled: employees.length === 0, className: "flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold shadow-md transition-colors disabled:opacity-50" }, React.createElement(DownloadIcon, { className: "w-5 h-5" }), t('export_report_csv'))
                ),
                React.createElement('div', { className: "bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 mb-6 flex flex-col gap-4" },
                    React.createElement('div', { className: "grid grid-cols-1 md:grid-cols-3 gap-4" },
                        React.createElement('div', { className: "relative" },
                            React.createElement(SearchIcon, { className: `absolute ${language === 'ar' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400` }),
                            React.createElement('input', { type: "text", placeholder: t('search_employees_placeholder'), value: filters.search, onChange: (e) => setFilters(prev => ({ ...prev, search: e.target.value })), className: `w-full ${language === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-black dark:text-white focus:ring-2 focus:ring-blue-500 outline-none` })
                        ),
                        React.createElement('select', { value: filters.department, onChange: (e) => setFilters(prev => ({ ...prev, department: e.target.value })), className: "px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-black dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" }, React.createElement('option', { value: "" }, t('all_departments')), filterOptions.departments.map(d => React.createElement('option', { key: d, value: d }, d))),
                        React.createElement('select', { value: filters.position, onChange: (e) => setFilters(prev => ({ ...prev, position: e.target.value })), className: "px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-black dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" }, React.createElement('option', { value: "" }, t('all_positions')), filterOptions.positions.map(p => React.createElement('option', { key: p, value: p }, p)))
                    ),
                    
                    hasAdvancedFilters && React.createElement('div', { className: "flex flex-wrap items-center gap-4 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800 animate-fade-in" },
                        React.createElement('span', { className: "text-xs font-bold text-blue-600 uppercase" }, "Smart Query Active:"),
                        filters.minSalary && React.createElement('span', { className: "text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-blue-200" }, `Min Salary: ${Number(filters.minSalary).toLocaleString()} IQD`),
                        filters.maxSalary && React.createElement('span', { className: "text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-blue-200" }, `Max Salary: ${Number(filters.maxSalary).toLocaleString()} IQD`),
                        filters.minHireDate && React.createElement('span', { className: "text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-blue-200" }, `${t('min_hire_date')}: ${filters.minHireDate}`),
                        filters.maxHireDate && React.createElement('span', { className: "text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded border border-blue-200" }, `${t('max_hire_date')}: ${filters.maxHireDate}`),
                        React.createElement('button', { onClick: () => setFilters(prev => ({ ...prev, minSalary: '', maxSalary: '', minHireDate: '', maxHireDate: '' })), className: "text-xs text-red-500 hover:underline" }, "Clear All Filters")
                    )
                ),
                React.createElement('div', { className: "flex-grow overflow-hidden bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm" },
                    isLoading ? React.createElement('div', { className: "flex items-center justify-center h-64" }, React.createElement(Spinner, { className: "text-blue-600" })) :
                    employees.length === 0 ? React.createElement('div', { className: "flex flex-col items-center justify-center h-64 text-slate-500" }, React.createElement(UsersIcon, { className: "w-16 h-16 opacity-20 mb-4" }), t('no_employee_records')) :
                    React.createElement('div', { className: "h-full overflow-auto" },
                        React.createElement('table', { className: "w-full text-left rtl:text-right border-collapse" },
                            React.createElement('thead', { className: "bg-slate-50 dark:bg-slate-900/50 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700" }, React.createElement('tr', null, [{ key: 'table_name', label: t('table_name') }, { key: 'table_dept', label: t('table_dept') }, { key: 'table_position', label: t('table_position') }, { key: 'table_email', label: t('table_email') }, { key: 'table_hire_date', label: t('table_hire_date') }, { key: 'table_salary', label: t('table_salary') }].map(h => React.createElement('th', { key: h.key, className: "px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider" }, h.label)))),
                            React.createElement('tbody', { className: "divide-y divide-slate-200 dark:divide-slate-700" }, employees.map(emp => (
                                React.createElement('tr', { key: emp.id, onContextMenu: (e) => handleRowContextMenu(e, emp), className: "hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-default" },
                                    React.createElement('td', { className: "px-6 py-4" }, React.createElement('div', { className: "text-sm font-semibold text-slate-900 dark:text-white" }, emp.name), React.createElement('div', { className: "text-xs text-slate-500" }, emp.phone)),
                                    React.createElement('td', { className: "px-6 py-4 text-sm text-slate-600 dark:text-slate-300" }, emp.department),
                                    React.createElement('td', { className: "px-6 py-4 text-sm text-slate-600 dark:text-slate-300" }, emp.position),
                                    React.createElement('td', { className: "px-6 py-4 text-sm text-slate-600 dark:text-slate-300" }, emp.email),
                                    React.createElement('td', { className: "px-6 py-4 text-sm text-slate-600 dark:text-slate-300" }, new Date(emp.hire_date).toLocaleDateString(language === 'ar' ? 'ar-IQ' : 'en-US')),
                                    React.createElement('td', { className: "px-6 py-4 text-sm font-mono font-bold text-blue-600 dark:text-blue-400" }, Number(emp.salary).toLocaleString(language === 'ar' ? 'ar-IQ' : 'en-US', { style: 'currency', currency: 'IQD' }))
                                )
                            )))
                        )
                    )
                )
            ),
            contextMenu && React.createElement(ContextMenu, { ...contextMenu, onClose: () => setContextMenu(null) })
        )
    );
};

export default EmployeeDataApp;
