
import React, { useState } from 'react';
import { TrashIcon, ShadowIcon, OcrIcon, GoogleDriveIcon, ClipIcon, SendIcon } from './icons.js';
import Spinner from './Spinner.js';
import { useLocalization } from '../contexts/LocalizationContext.js';

const ResultView = ({ 
    processedImages, 
    onDelete, 
    onRearrange, 
    onRemoveShadows, 
    shadowRemovalIndex,
    onExtractArabicText,
    ocrProcessingIndex,
    onSaveToDrive,
    driveUploadIndex,
    onUseAsAttachment,
    onSend,
    isOnline,
    isAiConfigured,
    profile
}) => {
  const [draggedIndex, setDraggedIndex] = useState(null);
  const { t } = useLocalization();
  const [sendingIndex, setSendingIndex] = useState(null);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };
  
  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex === null) return;
    if (draggedIndex !== dropIndex) {
      onRearrange(draggedIndex, dropIndex);
    }
    setDraggedIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleSendClick = (index) => {
      setSendingIndex(index);
      onSend(index, () => setSendingIndex(null));
  };

  return (
    React.createElement('div', { className: "w-full h-full flex flex-col p-4 bg-white dark:bg-black overflow-y-auto" },
       React.createElement('div', { className: "text-center mb-4" },
          React.createElement('h3', { className: "text-lg font-semibold text-gray-900 dark:text-white" },
            processedImages.length === 1
                ? t('result_success_single')
                : t('result_success_multiple').replace('{count}', String(processedImages.length))
          ),
          React.createElement('p', { className: "text-sm text-slate-600 dark:text-slate-400" }, t('result_reorder_prompt'))
       ),
      React.createElement('div', { className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" },
        processedImages.map((imageSrc, index) => {
            const isBeingDragged = index === draggedIndex;
            const isRemovingShadows = index === shadowRemovalIndex;
            const isExtractingText = index === ocrProcessingIndex;
            const isSavingToDrive = index === driveUploadIndex;
            const isSending = index === sendingIndex;
            const isProcessing = isRemovingShadows || isExtractingText || isSavingToDrive || isSending;
            const aiDisabled = isProcessing || !isOnline || !isAiConfigured;
            const disabledTitle = !isOnline ? t('unavailable_offline') : !isAiConfigured ? t('ai_not_configured') : "";

            let classNames = "bg-white dark:bg-gray-800 rounded-lg p-2 shadow-sm border border-slate-200 dark:border-gray-700 group relative transition-all";

            if (!isProcessing) {
              classNames += " cursor-grab";
            }

            if (isBeingDragged) {
                classNames += " opacity-50";
            }
          
            return (
                React.createElement('div',
                    {
                        key: index, 
                        draggable: !isProcessing,
                        onDragStart: (e) => !isProcessing && handleDragStart(e, index),
                        onDragOver: handleDragOver,
                        onDrop: (e) => handleDrop(e, index),
                        onDragEnd: handleDragEnd,
                        className: classNames
                    },
                    React.createElement('img', 
                        { 
                            src: imageSrc, 
                            alt: t('scanned_document_alt').replace('{index}', String(index + 1)),
                            className: `w-full h-auto object-contain rounded-md transition-opacity ${isProcessing ? 'opacity-25' : ''}`
                        }
                    ),
                    isProcessing && (
                        React.createElement('div', { className: "absolute inset-0 flex flex-col items-center justify-center bg-white/75 dark:bg-gray-900/75 rounded-lg" },
                            React.createElement(Spinner),
                            React.createElement('p', { className: "mt-2 text-sm font-semibold text-gray-900 dark:text-white" },
                                isRemovingShadows ? t('ai_removing_shadows') : 
                                isExtractingText ? t('extracting_arabic_text') :
                                isSavingToDrive ? t('saving_single_to_drive') : 
                                isSending ? t('uploading') : ''
                            )
                        )
                    ),
                    React.createElement('div', { className: "absolute bottom-2 right-2 bg-black/50 text-white text-xs font-bold px-2 py-1 rounded" },
                        index + 1
                    ),
                    React.createElement('div', { className: "absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity" },
                        React.createElement('button',
                            {
                                onClick: () => onDelete(index),
                                disabled: isProcessing,
                                className: "bg-red-600 hover:bg-red-700 text-white rounded-full p-1 flex items-center justify-center h-8 w-8",
                                'aria-label': t('delete_document_aria').replace('{index}', String(index + 1)),
                                title: t('delete_document_tooltip')
                            },
                            React.createElement(TrashIcon, { className: "w-4 h-4" })
                        ),
                        profile && React.createElement('button',
                            {
                                onClick: () => onSaveToDrive(index),
                                disabled: isProcessing,
                                className: "bg-white hover:bg-gray-200 text-gray-800 rounded-full p-1 flex items-center justify-center h-8 w-8",
                                'aria-label': t('save_to_drive_aria').replace('{index}', String(index + 1)),
                                title: t('save_to_drive_single')
                            },
                            React.createElement(GoogleDriveIcon, { className: "w-4 h-4", style: { color: '#0F9D58' } })
                        ),
                        React.createElement('button',
                            {
                                onClick: () => onRemoveShadows(index),
                                disabled: aiDisabled,
                                className: "bg-blue-600 hover:bg-blue-700 text-white rounded-full p-1 flex items-center justify-center h-8 w-8 disabled:bg-gray-500",
                                'aria-label': t('remove_shadows_aria').replace('{index}', String(index + 1)),
                                title: aiDisabled ? disabledTitle : t('remove_shadows_tooltip')
                            },
                            React.createElement(ShadowIcon, { className: "w-4 h-4" })
                        ),
                        React.createElement('button',
                            {
                                onClick: () => onExtractArabicText(index),
                                disabled: aiDisabled,
                                className: "bg-cyan-500 hover:bg-cyan-600 text-white rounded-full p-1 flex items-center justify-center h-8 w-8 disabled:bg-gray-500",
                                'aria-label': t('extract_text_aria').replace('{index}', String(index + 1)),
                                title: aiDisabled ? disabledTitle : t('extract_text_tooltip')
                            },
                            React.createElement(OcrIcon, { className: "w-4 h-4" })
                        ),
                         React.createElement('button',
                            {
                                onClick: () => onUseAsAttachment(index),
                                disabled: isProcessing,
                                className: "bg-purple-500 hover:bg-purple-600 text-white rounded-full p-1 flex items-center justify-center h-8 w-8",
                                title: t('use_as_attachment')
                            },
                            React.createElement(ClipIcon, { className: "w-4 h-4" })
                        ),
                        profile && React.createElement('button',
                            {
                                onClick: () => handleSendClick(index),
                                disabled: isProcessing,
                                className: "bg-indigo-600 hover:bg-indigo-700 text-white rounded-full p-1 flex items-center justify-center h-8 w-8",
                                title: t('send_to_users')
                            },
                            React.createElement(SendIcon, { className: "w-4 h-4" })
                        )
                    )
                )
            );
        })
      )
    )
  );
};

export default ResultView;