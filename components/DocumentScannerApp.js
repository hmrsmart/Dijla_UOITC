
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AppState } from '../types.js';
import CameraView from './CameraView.js';
import EditView from './EditView.js';
import ResultView from './ResultView.js';
import ControlPanel from './ControlPanel.js';
import { DocumentScannerIcon } from './icons.js';
import { getAutoEnhancementsOpenCV, dataURLtoBlob } from '../utils/imageProcessing.js';
import { removeShadowsWithAI, extractArabicTextWithAI } from '../services/geminiService.js';
import { uploadFileToDrive } from '../services/googleDriveService.js';
import OcrResultModal from './OcrResultModal.js';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { useNotification } from '../contexts/NotificationContext.js';
import { queueScanForUpload } from '../utils/db.js';
import SendDocumentModal from './SendDocumentModal.js';

const initialEnhancements = {
  brightness: 0,
  contrast: 1,
  isGrayscale: false,
  saturation: 1,
};

const DocumentScannerApp = ({ onScanComplete, onUseAsAttachment, initialTask, onTaskConsumed }) => {
  const { t } = useLocalization();
  const { getAccessToken, profile } = useAuth();
  const { showNotification } = useNotification();
  const [appState, setAppState] = useState(AppState.INITIAL);
  const [capturedImage, setCapturedImage] = useState(null);
  const [processedImages, setProcessedImages] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [enhancements, setEnhancements] = useState(initialEnhancements);
  const [isAutoEnhancing, setIsAutoEnhancing] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('a4_portrait');
  const [isBoxSelected, setIsBoxSelected] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [shadowRemovalIndex, setShadowRemovalIndex] = useState(null);
  const [ocrProcessingIndex, setOcrProcessingIndex] = useState(null);
  const [driveUploadIndex, setDriveUploadIndex] = useState(null);
  const [extractedText, setExtractedText] = useState(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isAiConfigured, setIsAiConfigured] = useState(true);
  const [isSavingPdfToStore, setIsSavingPdfToStore] = useState(false);

  const [showSendModal, setShowSendModal] = useState(false);
  const [documentToSend, setDocumentToSend] = useState(null);

  const fileInputRef = useRef(null);
  const editViewRef = useRef(null);

  useEffect(() => {
    document.title = t('scanner_app_title');
  }, [t]);

  // --- Handle AI Automation ---
  useEffect(() => {
      if (initialTask === 'start_camera' && appState === AppState.INITIAL) {
          setAppState(AppState.CAMERA);
          onTaskConsumed();
      }
  }, [initialTask, appState, onTaskConsumed]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleError = useCallback((message) => {
    setErrorMessage(message);
    setAppState(AppState.ERROR);
  }, []);

  const resetState = useCallback(() => {
    setAppState(AppState.INITIAL);
    setCapturedImage(null);
    setProcessedImages(null);
    setErrorMessage(null);
    setEnhancements(initialEnhancements);
    setAspectRatio('a4_portrait');
    setShadowRemovalIndex(null);
    setOcrProcessingIndex(null);
    setDriveUploadIndex(null);
    setExtractedText(null);
    setIsSavingPdfToStore(false);
    setDocumentToSend(null);
  }, []);

  const handleCapture = useCallback((imageDataUrl) => {
    setCapturedImage(imageDataUrl);
    setAppState(AppState.EDITING);
  }, []);
  
  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        handleError(t('please_select_image'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        if (typeof e.target?.result === 'string') {
          handleCapture(e.target.result);
        } else {
          handleError(t('failed_read_file'));
        }
      };
      reader.onerror = () => {
        handleError(t('error_reading_file'));
      }
      reader.readAsDataURL(file);
    }
  };

  const handleEditComplete = useCallback(async (processedDataUrls) => {
    if (!profile) {
        showNotification(t('login_required_to_save'), 'error');
        return;
    }
    setProcessedImages(processedDataUrls);
    setAppState(AppState.RESULT);

    const uploadOrQueueScan = async (url, index) => {
        const blob = dataURLtoBlob(url);
        if (!blob) return;

        const scanData = {
            id: crypto.randomUUID(),
            blob,
            fileName: `Scan ${new Date().toLocaleString()} (${index + 1}).png`,
            folderId: 'null',
            user: { id: profile.id, name: profile.name }
        };

        if (isOnline) {
            try {
                const formData = new FormData();
                formData.append('file', scanData.blob, scanData.fileName);
                formData.append('folderId', scanData.folderId);
                formData.append('user', JSON.stringify(scanData.user));
                
                const response = await fetch('/api/upload', { method: 'POST', body: formData });
                if (!response.ok) throw new Error('Upload failed with status ' + response.status);
            } catch (err) {
                console.warn('Upload failed, queuing scan.', err);
                await queueScanForUpload(scanData);
                showNotification(t('upload_failed_queued'), 'info');
            }
        } else {
            await queueScanForUpload(scanData);
        }
    };
    
    showNotification(t('saving_scans'), 'info');
    
    Promise.all(processedDataUrls.map((url, index) => uploadOrQueueScan(url, index))).then(() => {
        if (!isOnline) {
            showNotification(t('offline_scans_queued'), 'success');
        }
        if (window.syncOfflineScans) {
            window.syncOfflineScans();
        }
        onScanComplete();
    });
  }, [onScanComplete, profile, showNotification, t, isOnline]);

  const handleAutoEnhance = useCallback(async () => {
    if (!capturedImage) return;
    setIsAutoEnhancing(true);
    try {
      const suggestedEnhancements = await getAutoEnhancementsOpenCV(capturedImage);
      setEnhancements(prev => ({
          ...prev,
          ...suggestedEnhancements,
          isGrayscale: suggestedEnhancements.saturation !== undefined ? suggestedEnhancements.saturation <= 0.05 : prev.isGrayscale,
      }));
    } catch (error) {
        if (error.message === 'AI_NOT_CONFIGURED') {
            setIsAiConfigured(false);
        } else {
            console.error("Auto enhancement failed:", error);
            handleError(t('failed_auto_enhancements'));
        }
    } finally {
        setIsAutoEnhancing(false);
    }
  }, [capturedImage, handleError, t]);

  const handleRemoveShadows = useCallback(async (index) => {
    if (!processedImages) return;
    setShadowRemovalIndex(index);
    try {
        const resultUrl = await removeShadowsWithAI(processedImages[index]);
        setProcessedImages(currentImages => {
            if (!currentImages) return null;
            const newImages = [...currentImages];
            newImages[index] = resultUrl;
            return newImages;
        });
    } catch(error) {
        if (error.message === 'AI_NOT_CONFIGURED') {
            setIsAiConfigured(false);
        } else {
            console.error("Shadow removal failed:", error);
            handleError(t('failed_remove_shadows'));
        }
    } finally {
        setShadowRemovalIndex(null);
    }
  }, [processedImages, handleError, t]);

  const handleExtractArabicText = useCallback(async (index) => {
    if (!processedImages) return;
    setOcrProcessingIndex(index);
    try {
        const text = await extractArabicTextWithAI(processedImages[index]);
        setExtractedText({ text });
    } catch (error) {
        if (error.message === 'AI_NOT_CONFIGURED') {
            setIsAiConfigured(false);
        } else {
            console.error("Text extraction failed:", error);
            handleError(t('failed_extract_arabic_text'));
        }
    } finally {
        setOcrProcessingIndex(null);
    }
  }, [processedImages, handleError, t]);

  const handleSaveToDrive = useCallback(async (index) => {
    if (!profile || !processedImages || processedImages.length <= index) return;
    setDriveUploadIndex(index);
    try {
        const accessToken = await getAccessToken();
        if (!accessToken) throw new Error("Failed to get access token.");
        const dataUrl = processedImages[index];
        const blob = dataURLtoBlob(dataUrl);
        if (!blob) throw new Error("Failed to convert image to blob.");

        const fileName = `Scan - ${new Date().toLocaleString()}.png`;
        await uploadFileToDrive(accessToken, blob, fileName, 'image/png');
        alert(t('saved_single_to_drive_success'));
    } catch (e) {
        console.error("Error saving single file to drive:", e);
        alert(t('saved_single_to_drive_error'));
    } finally {
        setDriveUploadIndex(null);
    }
  }, [getAccessToken, profile, processedImages, t]);
  
  const createPdf = useCallback(async () => {
    if (!processedImages || processedImages.length === 0) return null;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const pageAspectRatio = pdfWidth / pdfHeight;

    for (let i = 0; i < processedImages.length; i++) {
        if (i > 0) pdf.addPage();
        const imgData = processedImages[i];
        try {
            const img = await new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () => reject(new Error(`Failed to load scanned image #${i + 1}`));
                image.src = imgData;
            });
            const imgAspectRatio = img.naturalWidth / img.naturalHeight;
            let finalWidth, finalHeight;
            if (imgAspectRatio > pageAspectRatio) {
                finalWidth = pdfWidth;
                finalHeight = pdfWidth / imgAspectRatio;
            } else {
                finalHeight = pdfHeight;
                finalWidth = pdfHeight * imgAspectRatio;
            }
            pdf.addImage(img, 'JPEG', (pdfWidth - finalWidth) / 2, (pdfHeight - finalHeight) / 2, finalWidth, finalHeight, undefined, 'FAST');
        } catch(error) { throw error; }
    }
    return pdf;
  }, [processedImages]);

  const handleExportPdf = useCallback(async () => {
      try {
          const pdf = await createPdf();
          if(pdf) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            pdf.save(`scans-${timestamp}.pdf`);
          }
      } catch (error) { alert(error.message); }
  }, [createPdf]);

  const handleSavePdfToStore = useCallback(async () => {
      if (!profile) {
           showNotification(t('login_required_to_save'), 'error');
           return;
      }
      setIsSavingPdfToStore(true);
      try {
          const pdf = await createPdf();
          if (!pdf) throw new Error("No PDF created");
          const pdfBlob = pdf.output('blob');
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const fileName = `Scans-${timestamp}.pdf`;
          const formData = new FormData();
          formData.append('file', pdfBlob, fileName);
          formData.append('folderId', 'null');
          formData.append('user', JSON.stringify({ id: profile.id, name: profile.name }));
          const response = await fetch('/api/upload', { method: 'POST', body: formData });
          if (!response.ok) throw new Error(await response.text());
          showNotification(t('save_pdf_to_store_success'), 'success');
      } catch (e) {
          showNotification(t('save_pdf_to_store_error'), 'error');
      } finally {
          setIsSavingPdfToStore(false);
      }
  }, [createPdf, profile, t, showNotification]);
  
  const handleUseAsAttachmentLocal = useCallback((index) => {
      if (!processedImages || !processedImages[index]) return;
      const dataUrl = processedImages[index];
      const [mime, base64] = dataUrl.split(';base64,');
      const type = mime.split(':')[1];
      onUseAsAttachment({ name: `Scanned-${new Date().getTime()}.png`, type: type, base64: base64 });
  }, [processedImages, onUseAsAttachment]);

  const handleSendClick = useCallback(async (index, onComplete) => {
       if (!profile) {
           showNotification(t('login_required_to_access'), 'error');
           onComplete();
           return;
       }
       try {
           const blob = dataURLtoBlob(processedImages[index]);
           const formData = new FormData();
           formData.append('file', blob, `Scan - ${new Date().toLocaleString()}.png`);
           formData.append('folderId', 'null');
           formData.append('user', JSON.stringify({ id: profile.id, name: profile.name }));
           const response = await fetch('/api/upload', { method: 'POST', body: formData });
           if (!response.ok) throw new Error('Upload failed');
           const savedDoc = await response.json();
           setDocumentToSend(savedDoc);
           setShowSendModal(true);
       } catch (error) {
           showNotification(t('error_unknown'), 'error');
       } finally { onComplete(); }
  }, [profile, processedImages, showNotification, t]);

  const handleSendToRecipients = async (recipients) => {
        if (!documentToSend || !profile) return;
        try {
            const assigneeIds = recipients.map(u => u.id);
            const customWorkflow = { name: `Sent to ${recipients.length} user(s)`, steps: [{ name: "Review", assigneeIds: assigneeIds }] };
            const response = await fetch(`/api/documents/${documentToSend.id}/start-workflow`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customWorkflow, user: { id: profile.id, name: profile.name } })
            });
            if (!response.ok) throw new Error(await response.text());
            showNotification("Document sent successfully!", 'success');
            setShowSendModal(false);
            setDocumentToSend(null);
        } catch (e) { showNotification(e.message, 'error'); }
    };

  const renderContent = () => {
    switch (appState) {
      case AppState.INITIAL:
        return (
          React.createElement('div', { className: "flex flex-col items-center justify-center h-full text-center text-slate-400 dark:text-slate-500" },
            React.createElement(DocumentScannerIcon, { className: "mb-4 w-24 h-24" }),
            React.createElement('h2', { className: "text-xl font-semibold text-slate-700 dark:text-slate-300" }, t('scanner_app_title')),
            React.createElement('p', null, t('initial_prompt'))
          )
        );
      case AppState.CAMERA:
        return React.createElement(CameraView, { onCapture: handleCapture, onError: handleError });
      case AppState.EDITING:
        return capturedImage ? React.createElement(EditView, { 
            ref: editViewRef, imageDataUrl: capturedImage, onComplete: handleEditComplete, onError: handleError, enhancements: enhancements, onEnhancementChange: setEnhancements, isAutoEnhancing: isAutoEnhancing, onSelectionChange: setIsBoxSelected, onHistoryChange: ({ canUndo, canRedo }) => { setCanUndo(canUndo); setCanRedo(canRedo); }
          }) : null;
      case AppState.RESULT:
        return processedImages ? (
            React.createElement(ResultView, { 
                    processedImages: processedImages, onDelete: (index) => setProcessedImages(imgs => imgs ? imgs.filter((_, i) => i !== index) : null), onRearrange: (dragIndex, dropIndex) => { setProcessedImages(imgs => { if (!imgs) return null; const newImgs = [...imgs]; const [draggedItem] = newImgs.splice(dragIndex, 1); newImgs.splice(dropIndex, 0, draggedItem); return newImgs; }); }, onRemoveShadows: handleRemoveShadows, shadowRemovalIndex: shadowRemovalIndex, onExtractArabicText: handleExtractArabicText, ocrProcessingIndex: ocrProcessingIndex, onSaveToDrive: handleSaveToDrive, driveUploadIndex: driveUploadIndex, onUseAsAttachment: handleUseAsAttachmentLocal, onSend: handleSendClick, isOnline: isOnline, isAiConfigured: isAiConfigured, profile: profile,
                }
            )
        ) : null;
      case AppState.ERROR:
        return (
          React.createElement('div', { className: "flex flex-col items-center justify-center h-full text-center text-red-500 p-4" },
            React.createElement('h2', { className: "text-xl font-semibold mb-2" }, t('error_generic_title')),
            React.createElement('p', null, errorMessage)
          )
        );
      default: return null;
    }
  };

  return (
    React.createElement('div', { id: "scanner-main-scroll-container", className: "flex-grow flex flex-col-reverse lg:flex-row overflow-hidden" },
      React.createElement('input', { type: "file", ref: fileInputRef, onChange: handleFileChange, className: "hidden", accept: "image/*" }),
       extractedText && ( React.createElement(OcrResultModal, { text: extractedText.text, onClose: () => setExtractedText(null) }) ),
      React.createElement('main', { className: "flex-grow bg-white dark:bg-black overflow-y-auto" }, renderContent()),
      React.createElement(ControlPanel, {
          appState: appState, enhancements: enhancements, onEnhancementChange: setEnhancements, onUseCameraClick: () => setAppState(AppState.CAMERA), onUploadClick: handleUploadClick, onCancel: () => appState === AppState.EDITING ? setAppState(AppState.INITIAL) : resetState(), onConfirm: () => editViewRef.current?.process(aspectRatio), onReset: () => editViewRef.current?.reset(), onScanAgain: resetState, onEditAgain: () => setAppState(AppState.EDITING), onAutoEnhance: handleAutoEnhance, onExportPdf: handleExportPdf, onError: handleError, processedImages: processedImages, aspectRatio: aspectRatio, onAspectRatioChange: setAspectRatio, onAddBox: () => editViewRef.current?.addBox(), onDeleteBox: () => editViewRef.current?.deleteSelectedBox(), isBoxSelected: isBoxSelected, onUndo: () => editViewRef.current?.undo(), onRedo: () => editViewRef.current?.redo(), canUndo: canUndo, canRedo: canRedo, isOnline: isOnline, isAiConfigured: isAiConfigured, onSavePdfToStore: handleSavePdfToStore, isSavingPdfToStore: isSavingPdfToStore
        }
      ),
      showSendModal && React.createElement(SendDocumentModal, { doc: documentToSend || { name: 'Scanned Document' }, onClose: () => setShowSendModal(false), onSend: handleSendToRecipients })
    )
  );
};

export default DocumentScannerApp;
