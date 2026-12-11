
import React, { useState, useCallback } from 'react';
import { AppState } from '../types.js';
import { CameraIcon, UploadIcon, CheckIcon, CancelIcon, ResetIcon, BrightnessIcon, ContrastIcon, BwIcon, ArrowLeftIcon, ScanIcon, DownloadIcon, PencilIcon, AutoIcon, ColorIcon, AddBoxIcon, TrashIcon, ShadowIcon, UndoIcon, RedoIcon, PdfIcon, ArchiveBoxIcon } from './icons.js';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { dataURLtoBlob } from '../utils/imageProcessing.js';
import { createFolderInDrive, uploadFileToDrive } from '../services/googleDriveService.js';

const ControlPanel = ({ 
    appState, 
    enhancements,
    onEnhancementChange,
    onUseCameraClick,
    onUploadClick,
    onCancel,
    onConfirm,
    onReset,
    onScanAgain,
    onEditAgain,
    onAutoEnhance,
    onExportPdf,
    onError,
    processedImages,
    aspectRatio,
    onAspectRatioChange,
    onAddBox,
    onDeleteBox,
    isBoxSelected,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    isOnline,
    isAiConfigured,
    onSavePdfToStore,
    isSavingPdfToStore
}) => {
  const { t } = useLocalization();
  const { getAccessToken, profile } = useAuth();
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);

  const handleDownload = async () => {
    if (!processedImages || processedImages.length === 0) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
    if (processedImages.length === 1) {
      const link = document.createElement('a');
      link.href = processedImages[0];
      link.download = `scan-${timestamp}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
  
    try {
      const zip = new JSZip();
      await Promise.all(processedImages.map(async (dataUrl, index) => {
        const response = await fetch(dataUrl);
        if (!response.ok) {
            throw new Error(t('error_zip_download').replace('{index}', String(index + 1)));
        }
        const blob = await response.blob();
        zip.file(`scan-${timestamp}-${index + 1}.png`, blob);
      }));
    
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement('a');
      const url = URL.createObjectURL(content);
      link.href = url;
      link.download = `scans-${timestamp}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to create ZIP file:", err);
      const message = err instanceof Error ? err.message : String(err);
      onError(message || t('error_zip_create'));
    }
  };

  const handleSaveToDrive = useCallback(async () => {
    if (!profile || !processedImages || processedImages.length === 0) return;
    setIsSavingToDrive(true);
    try {
        const accessToken = await getAccessToken();
        if (!accessToken) {
            throw new Error("Failed to get access token.");
        }
        const folderName = `Scanned Documents - ${new Date().toLocaleString()}`;
        const folderId = await createFolderInDrive(accessToken, folderName);
        
        for (const [index, dataUrl] of processedImages.entries()) {
            const blob = dataURLtoBlob(dataUrl);
            if (blob) {
                const fileName = `Scan-${index + 1}.png`;
                await uploadFileToDrive(accessToken, blob, fileName, 'image/png', folderId);
            }
        }
        alert(t('saved_to_drive_folder_success'));
    } catch (e) {
        console.error("Error saving to drive:", e);
        alert(t('saved_to_drive_error'));
    } finally {
        setIsSavingToDrive(false);
    }
  }, [getAccessToken, profile, processedImages, t]);
  
  const OfflineBanner = () => (
    React.createElement('div', { className: "bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 p-2 text-center text-sm" },
      React.createElement('p', { className: "mb-0" }, "Offline Mode")
    )
  )

  const renderInitialControls = () => (
    React.createElement('div', { className: "flex flex-col items-center justify-center text-center p-4 gap-4 animate-fade-in h-full" },
        !isOnline && React.createElement(OfflineBanner),
        React.createElement('div', { className: "flex-grow flex flex-col justify-center items-center" },
            React.createElement('h2', { className: "text-lg font-bold" }, t('control_panel_new_scan')),
            React.createElement('p', { className: "text-sm text-gray-600 dark:text-gray-400 mt-2 mb-4" },
                t('control_panel_new_scan_desc')
            ),
            React.createElement('div', { className: "w-full grid gap-3" },
                React.createElement('button',
                    {
                        onClick: onUseCameraClick,
                        className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                    },
                    React.createElement(CameraIcon, { className:"w-6 h-6" }),
                    React.createElement('span', null, t('use_camera'))
                ),
                 React.createElement('button',
                    {
                        onClick: onUploadClick,
                        className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
                    },
                    React.createElement(UploadIcon, { className:"w-6 h-6" }),
                    React.createElement('span', null, t('upload_image'))
                )
            )
        )
    )
  );
  
  const renderCameraControls = () => (
     React.createElement('div', { className: "flex flex-col h-full animate-fade-in p-4 text-center" },
        !isOnline && React.createElement(OfflineBanner),
        React.createElement('div', { className: "flex-grow" },
            React.createElement('h2', { className: "text-lg font-bold" }, t('camera_active')),
            React.createElement('p', { className: "text-sm text-gray-600 dark:text-gray-400 mt-2" }, t('camera_active_desc'))
        ),
        React.createElement('button',
            {
                onClick: onCancel,
                className: "mt-auto inline-flex items-center justify-center gap-3 px-4 py-2 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
            },
            React.createElement(ArrowLeftIcon, { className:"w-6 h-6" }),
            React.createElement('span', null, t('back_to_start'))
        )
    )
  )

  const renderEditControls = () => (
    React.createElement('div', { className: "flex flex-col h-full animate-fade-in" },
        !isOnline && React.createElement(OfflineBanner),
        React.createElement('div', { className: "flex flex-col gap-3" },
             React.createElement('h3', { className: "text-lg font-semibold text-gray-900 dark:text-gray-100" }, t('document_settings')),
             React.createElement('div', null,
                React.createElement('label', { htmlFor: "aspect-ratio", className: "block text-sm font-semibold text-gray-600 dark:text-gray-400 uppercase" }, t('document_type')),
                React.createElement('select',
                    {
                        id: "aspect-ratio",
                        value: aspectRatio,
                        onChange: (e) => onAspectRatioChange(e.target.value),
                        className: "mt-1 block w-full rounded-md border-gray-300 dark:border-gray-600 bg-white text-black shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    },
                    React.createElement('option', { value: "a4_portrait" }, t('doc_type_a4_portrait')),
                    React.createElement('option', { value: "a4_landscape" }, t('doc_type_a4_landscape')),
                    React.createElement('option', { value: "letter_portrait" }, t('doc_type_letter_portrait')),
                    React.createElement('option', { value: "letter_landscape" }, t('doc_type_letter_landscape')),
                    React.createElement('option', { value: "none" }, t('doc_type_none'))
                )
            ),
            React.createElement('div', { className: "border-t border-gray-200 dark:border-gray-700 pt-3" },
                React.createElement('h3', { className: "text-lg font-semibold text-gray-900 dark:text-gray-100" }, t('selection_tools')),
                React.createElement('div', { className: "grid grid-cols-2 gap-2 pt-2" },
                    React.createElement('button', { onClick: onAddBox, className: "inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700" },
                        React.createElement(AddBoxIcon, { className:"w-5 h-5" }), ' ', t('add_box')
                    ),
                     React.createElement('button', { onClick: onDeleteBox, disabled: !isBoxSelected, className: "inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700 disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-gray-800 dark:disabled:text-gray-500 disabled:cursor-not-allowed" },
                        React.createElement(TrashIcon, { className:"w-5 h-5" }), ' ', t('delete_selected')
                    )
                )
            ),
             React.createElement('div', { className: "border-t border-gray-200 dark:border-gray-700 pt-3" },
                React.createElement('div', { className: "flex justify-between items-center" },
                  React.createElement('h3', { className: "text-lg font-semibold text-gray-900 dark:text-gray-100" }, t('enhance')),
                  React.createElement('button', 
                    { 
                      onClick: onAutoEnhance, 
                      disabled: !isOnline || !isAiConfigured,
                      title: !isOnline ? t('unavailable_offline') : !isAiConfigured ? t('ai_not_configured') : "",
                      className: "inline-flex items-center gap-2 px-2 py-1 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed"
                    },
                      React.createElement(AutoIcon, { className:"w-4 h-4" }),
                      t('auto')
                  )
                ),
                
                React.createElement('div', { className: "mt-3" },
                    React.createElement('label', { htmlFor: "brightness", className: "text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2" },
                        React.createElement(BrightnessIcon, { className:"w-5 h-5" }), ' ', t('brightness')
                    ),
                    React.createElement('input', { id: "brightness", type: "range", min: "-100", max: "100", value: enhancements.brightness, onChange: (e) => onEnhancementChange({...enhancements, brightness: parseInt(e.target.value, 10)}), className: "w-full h-2 bg-slate-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-blue-500" })
                ),

                React.createElement('div', null,
                    React.createElement('label', { htmlFor: "contrast", className: "text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2" },
                        React.createElement(ContrastIcon, { className:"w-5 h-5" }), ' ', t('contrast')
                    ),
                    React.createElement('input', { id: "contrast", type: "range", min: "0.5", max: "3", step: "0.1", value: enhancements.contrast, onChange: (e) => onEnhancementChange({...enhancements, contrast: parseFloat(e.target.value)}), className: "w-full h-2 bg-slate-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-blue-500" })
                ),

                 React.createElement('div', null,
                    React.createElement('label', { htmlFor: "saturation", className: "text-sm text-gray-600 dark:text-gray-400 flex items-center gap-2" },
                        React.createElement(ColorIcon, { className:"w-5 h-5" }), ' ', t('saturation')
                    ),
                    React.createElement('input', { id: "saturation", type: "range", min: "0", max: "2", step: "0.05", value: enhancements.saturation, onChange: (e) => onEnhancementChange({...enhancements, saturation: parseFloat(e.target.value), isGrayscale: parseFloat(e.target.value) <= 0.05 }), className: "w-full h-2 bg-slate-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-blue-500" })
                ),

                React.createElement('div', { className: "pt-2" },
                     React.createElement('button', { onClick: () => onEnhancementChange({...enhancements, isGrayscale: !enhancements.isGrayscale, saturation: !enhancements.isGrayscale ? 0 : 1}), className: `w-full inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm ${enhancements.isGrayscale ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700'}` },
                        React.createElement(BwIcon, { className:"w-5 h-5" }), ' ', t('black_and_white')
                    )
                )
            )
        ),
        
        React.createElement('div', { className: "border-t border-gray-200 dark:border-gray-700 mt-4 pt-4" },
            React.createElement('div', { className: "grid grid-cols-3 gap-2" },
                 React.createElement('button', { onClick: onUndo, disabled: !canUndo, className: "inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed" },
                    React.createElement(UndoIcon, { className:"w-5 h-5" }), ' ', t('undo')
                ),
                React.createElement('button', { onClick: onRedo, disabled: !canRedo, className: "inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed" },
                    React.createElement(RedoIcon, { className:"w-5 h-5" }), ' ', t('redo')
                ),
                React.createElement('button', { onClick: onReset, className: "inline-flex items-center justify-center gap-2 px-3 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700" },
                    React.createElement(ResetIcon, { className:"w-5 h-5" }), ' ', t('reset')
                )
            )
        ),

        React.createElement('div', { className: "mt-auto pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-around items-center" },
            React.createElement('button', { onClick: onCancel, className: "p-3 bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 dark:bg-gray-800 dark:text-white rounded-full dark:hover:bg-gray-700", 'aria-label': t('cancel_aria') },
              React.createElement(CancelIcon, { className:"w-8 h-8" })
            ),
            React.createElement('button', { onClick: onConfirm, className: "w-20 h-20 bg-blue-600 text-white rounded-full hover:bg-blue-700 flex items-center justify-center", 'aria-label': t('confirm_aria') },
              React.createElement(CheckIcon, { className:"w-10 h-10" })
            )
        )
    )
  );

  const renderResultControls = () => {
    return (
        React.createElement('div', { className: "flex flex-col h-full animate-fade-in p-4 text-center" },
            !isOnline && React.createElement(OfflineBanner),
            React.createElement('h2', { className: "text-lg font-bold" }, t('scan_complete')),
            React.createElement('p', { className: "text-sm text-gray-600 dark:text-gray-400 mt-2 mb-4" }, t('scan_complete_desc')),
            React.createElement('div', { className: "grid gap-3" },
                React.createElement('button',
                    {
                        onClick: onSavePdfToStore,
                        disabled: isSavingPdfToStore,
                        className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-500"
                    },
                    isSavingPdfToStore ? (
                        React.createElement(React.Fragment, null,
                             React.createElement('svg', {className: "animate-spin -ml-1 mr-3 h-5 w-5 text-white", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24"}, React.createElement('circle', {className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4"}), React.createElement('path', {className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"})),
                            t('saving_pdf_to_store')
                        )
                    ) : (
                        React.createElement(React.Fragment, null,
                            React.createElement(ArchiveBoxIcon, { className: "w-6 h-6" }),
                            React.createElement('span', null, t('save_pdf_to_store'))
                        )
                    )
                ),
                profile && React.createElement('button',
                    {
                        onClick: handleSaveToDrive,
                        disabled: isSavingToDrive,
                        className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500"
                    },
                    isSavingToDrive ? (
                        React.createElement(React.Fragment, null,
                             React.createElement('svg', {className: "animate-spin -ml-1 mr-3 h-5 w-5 text-white", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24"}, React.createElement('circle', {className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4"}), React.createElement('path', {className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"})),
                            t('saving_to_drive')
                        )
                    ) : (
                        React.createElement(React.Fragment, null,
                            React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "mr-2", style: { height: '1.5rem', width: '1.5rem' }, fill: "currentColor", viewBox: "0 0 16 16" },
                                React.createElement('path', { d: "M8.703 1.065c-.32-.68-1.085-.68-1.406 0L.91 11.826a.91.91 0 0 0 .703 1.385h12.774a.91.91 0 0 0 .703-1.385zM6.02 8.76L8 5.103 9.98 8.76z" }),
                                React.createElement('path', { d: "M3.138 12.394l4.98-3.634 4.98 3.634-2.49 4.314a.91.91 0 0 1-1.573 0z" })
                            ),
                            React.createElement('span', null, t('save_all_to_drive'))
                        )
                    )
                ),
                 React.createElement('button',
                {
                    onClick: onExportPdf,
                    className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
                },
                React.createElement(PdfIcon, { className:"w-6 h-6" }),
                React.createElement('span', null, t('export_pdf'))
                ),
                React.createElement('button',
                {
                    onClick: handleDownload,
                    className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
                },
                React.createElement(DownloadIcon, { className:"w-6 h-6" }),
                React.createElement('span', null, t('download_images'))
                ),
                React.createElement('button',
                {
                    onClick: onEditAgain,
                    className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
                },
                React.createElement(PencilIcon, { className:"w-6 h-6" }),
                React.createElement('span', null, t('edit_scan'))
                ),
                React.createElement('button',
                {
                    onClick: onScanAgain,
                    className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
                },
                React.createElement(ScanIcon, { className:"w-6 h-6" }),
                React.createElement('span', null, t('scan_another'))
                )
            )
        )
      );
  }
  
  const renderErrorControls = () => (
      React.createElement('div', { className: "flex flex-col h-full animate-fade-in p-4 text-center" },
          React.createElement('h2', { className: "text-lg font-bold text-red-500" }, t('error_title')),
           React.createElement('p', { className: "text-sm text-gray-600 dark:text-gray-400 mt-2 mb-4" }, t('error_desc')),
           React.createElement('button',
              {
                onClick: onScanAgain, // same as reset
                className: "inline-flex items-center justify-center gap-3 px-4 py-3 border border-transparent text-base font-medium rounded-md shadow-sm bg-white border-slate-200 text-slate-900 hover:bg-slate-50 dark:bg-gray-600 dark:text-white dark:border-gray-500 dark:hover:bg-gray-700"
              },
              React.createElement(ResetIcon, { className:"w-6 h-6" }),
              React.createElement('span', null, t('start_over'))
            )
      )
  )

  return (
    React.createElement('aside', { id: "control-panel-scroll", className: "flex-shrink-0 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 p-3 sm:p-4 flex flex-col overflow-y-auto w-full lg:w-80 max-h-[50vh] lg:max-h-none" },
        appState === AppState.INITIAL && renderInitialControls(),
        appState === AppState.CAMERA && renderCameraControls(),
        appState === AppState.EDITING && renderEditControls(),
        appState === AppState.RESULT && renderResultControls(),
        appState === AppState.ERROR && renderErrorControls()
    )
  );
};

export default ControlPanel;