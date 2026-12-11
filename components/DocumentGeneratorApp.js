
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { SmartUoitcIcon, PrintIcon, GoogleDriveIcon, GlobeIcon, CancelIcon, ArchiveBoxIcon, PdfIcon, SendIcon } from './icons.js';
import { generateDocumentWithAI } from '../services/geminiService.js';
import { useAuth } from '../contexts/AuthContext.js';
import { uploadFileToDrive } from '../services/googleDriveService.js';
import { useNotification } from '../contexts/NotificationContext.js';
import SendDocumentModal from './SendDocumentModal.js';

// --- Types ---
export const DocumentType = {
    InternalMemorandum: "مذكرة داخلية",
    OfficialMeetingMinutes: "محضر اجتماع رسمي",
    InternalAdministrativeOrder: "أمر إداري داخلي",
    ResponseToIncomingDocument: "رد على مستند وارد",
    ExternalOfficialLetter: "كتاب رسمي خارجي",
};

// --- Sub-Components ---

const LogoIcon = ({ className }) => {
    return React.createElement(SmartUoitcIcon, { className: className });
};

const DocumentHeader = () => {
    const { t } = useLocalization();
    return (
        React.createElement('div', { className: "flex flex-wrap justify-around sm:justify-between items-center gap-2 p-2 sm:p-4 border-b-4 border-slate-700 bg-blue-100" },
            React.createElement('div', { className: "text-center text-sm font-bold font-amiri text-slate-800" },
                React.createElement('p', null, t('republic_of_iraq')),
                React.createElement('p', null, t('ministry_of_higher_education')),
                React.createElement('p', null, t('uoitc_name_arabic'))
            ),
            React.createElement('div', { className: "flex-shrink-0 flex flex-col items-center gap-2" },
                React.createElement(LogoIcon, { className: "h-20 w-auto" }),
                React.createElement('img', { src: "/slogan-48.png", alt: "Slogan", className: "h-14 w-auto object-contain" })
            ),
            React.createElement('div', { className: "text-center text-xs font-bold text-slate-800" },
                React.createElement('p', null, t('republic_of_iraq_en')),
                React.createElement('p', null, t('ministry_of_higher_education_en_1')),
                React.createElement('p', null, t('ministry_of_higher_education_en_2')),
                React.createElement('p', null, t('uoitc_name_en_1')),
                React.createElement('p', null, t('uoitc_name_en_2'))
            )
        )
    );
};

const DocumentFooter = () => {
    const { t } = useLocalization();
    return (
        React.createElement('div', { className: "mt-auto border-t-4 border-slate-700 bg-blue-100 p-2 text-xs text-slate-700" },
             React.createElement('div', { className: "flex flex-col sm:flex-row justify-between items-center text-center sm:text-left gap-2 px-2 sm:px-4" },
                React.createElement('div', { className: "font-amiri text-xs sm:text-sm" },
                    React.createElement('p', null, t('university_address'))
                ),
                React.createElement('div', { className: "flex items-center space-x-4 space-x-reverse" },
                    React.createElement('div', { dir: "ltr" },
                       React.createElement('p', { className: "flex items-center justify-center sm:justify-start" },
                           React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "h-3 w-3 mr-1", fill: "none", viewBox: "0 0 24 24", stroke: "currentColor" }, React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, d: "M21.75 6.75v10.5a2.25 2.25 0 01-2.25-2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" })),
                           React.createElement('span', null, "Info@uoitc.edu.iq or uoitc@uoitc.edu.iq")
                       ),
                       React.createElement('p', { className: "flex items-center justify-center sm:justify-start" },
                          React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "h-3 w-3 mr-1", fill: "none", viewBox: "0 0 24 24", stroke: "currentColor" }, React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, d: "M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" })),
                           React.createElement('span', null, "www.uoitc.edu.iq")
                       )
                    )
                )
            )
        )
    );
};

const Placeholder = () => {
    const { t } = useLocalization();
    return (
    React.createElement('div', { className: "text-center text-slate-400 p-10" },
        React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "mx-auto h-16 w-16 mb-4", fill: "none", viewBox: "0 0 24 24", stroke: "currentColor" }, React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, d: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" })),
        React.createElement('p', { className: "font-semibold" }, t('doc_preview_placeholder_title')),
        React.createElement('p', { className: "text-sm" }, t('doc_preview_placeholder_desc'))
    ));
};

const LoadingState = () => {
    const { t } = useLocalization();
    return (
    React.createElement('div', { className: "flex flex-col justify-center items-center text-center text-slate-500 p-10" },
        React.createElement('svg', { className: "animate-spin h-12 w-12 text-blue-500 mb-4", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24" },
            React.createElement('circle', { className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4" }),
            React.createElement('path', { className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" })
        ),
        React.createElement('p', { className: "font-semibold text-lg" }, t('doc_preview_loading_title')),
        React.createElement('p', { className: "text-sm" }, t('doc_preview_loading_desc'))
    ));
};

const ErrorState = ({ message }) => {
    const { t } = useLocalization();
    return (
    React.createElement('div', { className: "text-center text-red-500 bg-red-50 border border-red-200 rounded-lg p-10" },
         React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "mx-auto h-12 w-12 mb-4", fill: "none", viewBox: "0 0 24 24", stroke: "currentColor" }, React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, d: "M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" })),
        React.createElement('p', { className: "font-bold" }, t('doc_preview_error_title')),
        React.createElement('p', null, message)
    ));
};


const DocumentPreview = React.forwardRef(({ doc, isLoading, error }, ref) => {
    const { t } = useLocalization();
    const currentDate = new Date().toLocaleDateString('ar-EG-u-nu-latn', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });

    const englishCurrentDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });

    const editableClassName = "hover:bg-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-400 focus:bg-blue-50 rounded-sm px-1 transition-all duration-150 cursor-text";
    
    const renderContent = () => {
        if (isLoading) return React.createElement(LoadingState);
        if (error) return React.createElement(ErrorState, { message: error });
        if (!doc) return React.createElement(Placeholder);

        const currentYear = new Date().getFullYear();

        return (
            React.createElement('div', { ref: ref, className: "relative bg-white shadow-2xl w-[1240px] h-[1754px] flex-shrink-0 flex flex-col font-amiri text-slate-900 overflow-hidden" },
                React.createElement('div', { className: "absolute inset-0 flex items-center justify-center z-0" },
                    React.createElement(LogoIcon, { className: "h-80 w-80 text-slate-500 opacity-10" })
                ),
                React.createElement('div', { className: "relative z-10 flex flex-col flex-grow" },
                    React.createElement(DocumentHeader),
                     React.createElement('div', { className: "flex flex-row flex-grow" },
                        React.createElement('div', { className: "flex-grow p-12 pr-4 pl-16 flex flex-col" },
                            React.createElement('div', { className: "flex justify-between mb-8 text-sm" },
                                React.createElement('div', null,
                                    React.createElement('p', null, React.createElement('span', { className: "font-bold" }, t('doc_num_label'), " :"), " ", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docOfficeCode || ''), "/", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docTypeCode || ''), "/", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docSequenceNumber || ''), "/", currentYear),
                                    React.createElement('p', null, React.createElement('span', { className: "font-bold" }, t('doc_date_label'), " :"), " ", currentDate)
                                ),
                                React.createElement('div', { className: "text-left" },
                                    React.createElement('p', { dir: "ltr" }, React.createElement('span', { className: "font-bold" }, t('doc_num_label_en'), ":"), " ", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docOfficeCode || ''), "/", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docTypeCode || ''), "/", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.docSequenceNumber || ''), "/", currentYear),
                                    React.createElement('p', { dir: "ltr" }, React.createElement('span', { className: "font-bold" }, t('doc_date_label_en'), ":"), " ", englishCurrentDate)
                                )
                            ),
                            React.createElement('div', { className: "mb-6" },
                                React.createElement('h3', { contentEditable: true, suppressContentEditableWarning: true, className: `font-bold text-lg ${editableClassName}` }, doc.to)
                            ),
                            React.createElement('div', { className: "text-center mb-8" },
                                React.createElement('h4', { className: "font-bold underline text-lg" }, t('doc_subject_prefix'), " / ", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.subject))
                            ),
                            React.createElement('p', { contentEditable: true, suppressContentEditableWarning: true, className: `mb-6 font-bold ${editableClassName}` }, doc.greeting),
                            React.createElement('div', { contentEditable: true, suppressContentEditableWarning: true, className: `text-base leading-loose whitespace-pre-wrap flex-grow ${editableClassName}` },
                                doc.body
                            ),
                            React.createElement('div', { className: "flex justify-center mt-8" },
                                React.createElement('p', { contentEditable: true, suppressContentEditableWarning: true, className: `font-bold ${editableClassName}` }, doc.closing)
                            ),
                            doc.cc && doc.cc.length > 0 && (
                                React.createElement('div', { className: "mt-auto pt-8 text-xs" },
                                    React.createElement('p', { className: "font-bold" }, t('doc_cc_label'), ":"),
                                    React.createElement('ul', { className: "list-inside pr-4" },
                                        doc.cc.map((item, index) => (
                                            React.createElement('li', { key: index }, "- ", React.createElement('span', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, item))
                                        ))
                                    )
                                )
                            ),
                            React.createElement('div', { className: "mt-8 w-1/3 mr-auto text-center" },
                                React.createElement('p', { contentEditable: true, suppressContentEditableWarning: true, className: `font-bold ${editableClassName}` }, doc.signatureName),
                                React.createElement('p', { contentEditable: true, suppressContentEditableWarning: true, className: editableClassName }, doc.signatureTitle),
                                React.createElement('p', { className: "text-sm mt-2" }, currentDate)
                            )
                        ),
                        React.createElement('div', { className: "w-10 bg-blue-300 flex items-center justify-center p-1 flex-shrink-0" },
                            React.createElement('p', { className: "text-blue-900 font-bold text-3xl tracking-wider transform -rotate-90 whitespace-nowrap origin-center" },
                                "University of Information Technology & Communications"
                            )
                        )
                    ),
                    React.createElement(DocumentFooter)
                )
            )
        );
    }
    
    return renderContent();
});

// --- Main App Component ---

const DocumentGeneratorApp = ({ attachment, initialTask, onTaskConsumed }) => {
    const { t, language } = useLocalization();
    const { getAccessToken, profile } = useAuth();
    const { showNotification } = useNotification();
    const [docType, setDocType] = useState(DocumentType.InternalMemorandum);
    const [prompt, setPrompt] = useState('');
    const [uploadedFile, setUploadedFile] = useState(null);
    const [generatedDoc, setGeneratedDoc] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isDocGenerated, setIsDocGenerated] = useState(false);
    const [isOnline, setIsOnline] = useState(() => navigator.onLine);
    const [isAiConfigured, setIsAiConfigured] = useState(true);
    const [isSavingToDrive, setIsSavingToDrive] = useState(false);
    const [isSavingToStore, setIsSavingToStore] = useState(false);
    const [isSending, setIsSending] = useState(false);
    
    const [savedDocument, setSavedDocument] = useState(null);
    const [showSendModal, setShowSendModal] = useState(false);

    const [isListening, setIsListening] = useState(false);
    const [interimTranscript, setInterimTranscript] = useState('');
    const [voiceInputLang, setVoiceInputLang] = useState(language);

    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const docPreviewRef = useRef(null);
    const scaleContainerRef = useRef(null);
    const [scale, setScale] = useState(1);

    const recognitionRef = useRef(null);
    const silenceTimerRef = useRef(null);
    const baseTranscriptRef = useRef('');
    const finalTranscriptRef = useRef('');

    useEffect(() => {
        document.title = t('generator_placeholder_title');
    }, [t]);
    
    useEffect(() => {
        const observer = new ResizeObserver(entries => {
            if (entries[0]) {
                const containerWidth = entries[0].contentRect.width;
                setScale(Math.min(1, (containerWidth - 32) / 1240)); 
            }
        });
        const currentRef = scaleContainerRef.current;
        if (currentRef) observer.observe(currentRef);
        return () => { if (currentRef) observer.unobserve(currentRef); observer.disconnect(); };
    }, [isPreviewOpen]);

    useEffect(() => { if (attachment) setUploadedFile(attachment); }, [attachment]);

    const handleGenerate = useCallback(async (overridingPrompt = null) => {
        const currentPrompt = overridingPrompt || prompt;
        if (!currentPrompt) return;
        setIsLoading(true);
        setError(null);
        setGeneratedDoc(null);
        setIsDocGenerated(false);
        setSavedDocument(null);
        try {
            const doc = await generateDocumentWithAI(docType, currentPrompt, uploadedFile);
            setGeneratedDoc(doc);
            setIsDocGenerated(true);
            if (window.innerWidth < 1024) setIsPreviewOpen(true);
        } catch (err) {
            if (err.message === 'AI_NOT_CONFIGURED') {
                setIsAiConfigured(false);
                setError(t('ai_not_configured'));
            } else { setError(err.message || t('error_unknown')); }
            setIsDocGenerated(false);
        } finally { setIsLoading(false); }
    }, [docType, prompt, uploadedFile, t]);

    // --- Task Auto-Completion Hook ---
    useEffect(() => {
        if (initialTask && !isLoading && !isDocGenerated) {
            setPrompt(initialTask);
            onTaskConsumed();
            const timer = setTimeout(() => { handleGenerate(initialTask); }, 200);
            return () => clearTimeout(timer);
        }
    }, [initialTask, isLoading, isDocGenerated, handleGenerate, onTaskConsumed]);
    
    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
    }, []);

    const handleReset = useCallback(() => {
        setDocType(DocumentType.InternalMemorandum);
        setPrompt('');
        setUploadedFile(null);
        setGeneratedDoc(null);
        setError(null);
        setIsLoading(false);
        setIsDocGenerated(false);
        setIsPreviewOpen(false);
        setSavedDocument(null);
    }, []);

    const generatePdf = useCallback(async () => {
        const sourceElement = docPreviewRef.current;
        if (!sourceElement) throw new Error("Document preview is not available.");
        const clone = sourceElement.cloneNode(true);
        clone.style.position = 'absolute';
        clone.style.left = '-9999px';
        clone.style.top = '0px';
        clone.style.transform = 'none'; 
        clone.style.width = '1240px'; 
        clone.style.height = '1754px';
        document.body.appendChild(clone);
        let canvas;
        try {
            canvas = await window.html2canvas(clone, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
        } finally { document.body.removeChild(clone); }
        if (canvas.width === 0 || canvas.height === 0) throw new Error("Generated canvas has zero dimensions.");
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const canvasAspectRatio = canvas.width / canvas.height;
        const pageAspectRatio = pdfWidth / pdfHeight;
        let finalWidth, finalHeight;
        if (canvasAspectRatio > pageAspectRatio) {
            finalWidth = pdfWidth;
            finalHeight = pdfWidth / canvasAspectRatio;
        } else {
            finalHeight = pdfHeight;
            finalWidth = pdfHeight * canvasAspectRatio;
        }
        pdf.addImage(canvas, 'JPEG', (pdfWidth - finalWidth) / 2, (pdfHeight - finalHeight) / 2, finalWidth, finalHeight, undefined, 'FAST');
        return pdf;
    }, []);

    const handleExportPDF = useCallback(async () => {
        if (!isDocGenerated) return;
        try {
            const pdf = await generatePdf();
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            pdf.save(`document-${timestamp}.pdf`);
        } catch (error) { setError(error.message || t('doc_preview_error_title')); }
    }, [isDocGenerated, generatePdf, t]);
    
    const handleSaveToDrive = useCallback(async () => {
        if (!isDocGenerated || !profile) { showNotification(t('login_required_to_save'), 'error'); return; }
        setIsSavingToDrive(true);
        try {
            const accessToken = await getAccessToken();
            if (!accessToken) throw new Error("Failed to get access token.");
            const pdf = await generatePdf();
            const pdfBlob = pdf.output('blob');
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            await uploadFileToDrive(accessToken, pdfBlob, `Official-Document-${timestamp}.pdf`, 'application/pdf');
            alert(t('save_generated_to_drive_success'));
        } catch (e) { alert(t('save_generated_to_drive_error')); } finally { setIsSavingToDrive(false); }
    }, [isDocGenerated, profile, t, generatePdf, getAccessToken, showNotification]);
    
    const handleSaveToStore = useCallback(async (silent = false) => {
        if (!isDocGenerated || !profile) { if (!silent) showNotification(t('login_required_to_save'), 'error'); return null; }
        setIsSavingToStore(true);
        try {
            const pdf = await generatePdf();
            const pdfBlob = pdf.output('blob');
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const formData = new FormData();
            formData.append('file', pdfBlob, `Official-Document-${timestamp}.pdf`);
            formData.append('folderId', 'null'); 
            formData.append('user', JSON.stringify({ id: profile.id, name: profile.name }));
            const response = await fetch('/api/upload', { method: 'POST', body: formData });
            if (!response.ok) throw new Error(await response.text());
            const savedDoc = await response.json();
            setSavedDocument(savedDoc);
            if (!silent) showNotification(t('save_to_store_success'), 'success');
            return savedDoc;
        } catch (e) { if (!silent) showNotification(t('save_to_store_error'), 'error'); throw e; } finally { setIsSavingToStore(false); }
    }, [isDocGenerated, profile, t, generatePdf, showNotification]);

    const handlePrint = useCallback(() => {
        if (!docPreviewRef.current || !isDocGenerated) return;
        const printFrame = document.createElement('iframe');
        printFrame.style.visibility = 'hidden';
        printFrame.style.position = 'absolute';
        printFrame.style.width = '0';
        printFrame.style.height = '0';
        document.body.appendChild(printFrame);
        const frameDoc = printFrame.contentWindow?.document;
        if (!frameDoc) { document.body.removeChild(printFrame); return; }
        frameDoc.open();
        frameDoc.write(`<!DOCTYPE html><html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}"><head></head><body></body></html>`);
        const styleAndLinkTags = document.head.querySelectorAll('link[rel="stylesheet"], style');
        styleAndLinkTags.forEach(tag => frameDoc.head.appendChild(tag.cloneNode(true)));
        const printStyles = frameDoc.createElement('style');
        printStyles.textContent = `@page { size: A4; margin: 0; } @media print { html, body { margin: 0 !important; padding: 0 !important; width: 210mm; height: 297mm; } body > div { box-shadow: none !important; margin: 0 !important; width: 100% !important; height: 100% !important; display: flex !important; flex-direction: column !important; page-break-after: always; } .bg-blue-100 { background-color: #EBF8FF !important; } .border-slate-700 { border-color: #334155 !important; } .bg-blue-300 { background-color: #90CDF4 !important; } } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }`;
        frameDoc.head.appendChild(printStyles);
        const contentToPrint = docPreviewRef.current.cloneNode(true);
        frameDoc.body.appendChild(contentToPrint);
        setTimeout(() => {
            try {
                printFrame.contentWindow?.focus();
                printFrame.contentWindow?.print();
                const afterPrintHandler = () => { if (printFrame.parentNode) document.body.removeChild(printFrame); };
                printFrame.contentWindow?.addEventListener('afterprint', afterPrintHandler);
                setTimeout(() => { if (printFrame.parentNode) document.body.removeChild(printFrame); }, 2000);
            } catch (e) { if (printFrame.parentNode) document.body.removeChild(printFrame); }
        }, 500);
        frameDoc.close();
    }, [isDocGenerated, language]);
    
    const handleSendClick = async () => {
        if (!profile) { showNotification(t('login_required_to_access'), 'error'); return; }
        if (savedDocument) { setShowSendModal(true); return; }
        try {
            const doc = await handleSaveToStore(true);
            if (doc) setShowSendModal(true);
        } catch (error) { showNotification("Failed to prepare document for sending.", 'error'); }
    };
    
    const handleSendToRecipients = async (recipients) => {
        if (!savedDocument || !profile) return;
        setIsSending(true);
        try {
            const assigneeIds = recipients.map(u => u.id);
            const customWorkflow = { name: `Sent to ${recipients.length} user(s)`, steps: [{ name: "Review", assigneeIds: assigneeIds }] };
            const response = await fetch(`/api/documents/${savedDocument.id}/start-workflow`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customWorkflow, user: { id: profile.id, name: profile.name } })
            });
            if (!response.ok) throw new Error(await response.text());
            showNotification("Document sent successfully!", 'success');
            setShowSendModal(false);
        } catch (e) { showNotification(e.message, 'error'); } finally { setIsSending(false); }
    };

    const handleListen = () => {
        const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognitionAPI) { alert(t('alert_speech_recognition_unsupported')); return; }
        if (isListening) { recognitionRef.current?.stop(); return; }
        const recognition = new SpeechRecognitionAPI();
        recognition.lang = voiceInputLang === 'ar' ? 'ar-SA' : 'en-US';
        recognition.continuous = !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        recognition.interimResults = true;
        recognitionRef.current = recognition;
        baseTranscriptRef.current = prompt;
        finalTranscriptRef.current = ''; 
        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event) => {
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) finalTranscriptRef.current += (finalTranscriptRef.current ? ' ' : '') + event.results[i][0].transcript.trim();
                else interim += event.results[i][0].transcript;
            }
            let newPrompt = baseTranscriptRef.current;
            if (finalTranscriptRef.current) { if (newPrompt && !newPrompt.endsWith(' ')) newPrompt += ' '; newPrompt += finalTranscriptRef.current; }
            setPrompt(newPrompt);
            setInterimTranscript(interim);
            silenceTimerRef.current = setTimeout(() => recognitionRef.current?.stop(), 3000);
        };
        recognition.onerror = () => setIsListening(false);
        recognition.onend = () => {
            setIsListening(false);
            if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
            setInterimTranscript(curr => { if (curr.trim()) setPrompt(p => p + (p && !p.endsWith(' ') ? ' ' : '') + curr.trim()); return ''; });
            recognitionRef.current = null;
        };
        recognition.start();
    };

    const handleFileChange = useCallback((event) => {
        const file = event.target.files?.[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) { alert(t('alert_file_too_large')); return; }
            const reader = new FileReader();
            reader.onloadend = () => {
                const b64 = reader.result?.toString().split(',')[1];
                if (b64) setUploadedFile({ name: file.name, type: file.type, base64: b64 });
            };
            reader.readAsDataURL(file);
        }
    }, [t]);

    const aiDisabled = !isOnline || !isAiConfigured;

    return (
        React.createElement('div', { className: "flex-grow flex flex-col lg:flex-row overflow-hidden bg-white dark:bg-slate-800" },
            React.createElement('div', { id: "docgen-control-panel-scroll", className: "w-full lg:w-1/3 xl:w-1/4 p-4 bg-white dark:bg-slate-900 flex flex-col text-slate-900 dark:text-slate-200 overflow-y-auto" },
                !isOnline && (React.createElement('div', { className: "p-3 mb-4 bg-yellow-100 border border-yellow-400 text-yellow-800 text-sm font-semibold rounded-lg text-center" }, "You are currently offline. AI features are unavailable.")),
                React.createElement('div', { className: "space-y-6" },
                     React.createElement('div', { className: "p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700" },
                         React.createElement('h2', { className: "text-xl font-bold text-slate-800 dark:text-white text-center" }, t('docgen_title'))
                     ),
                    React.createElement(React.Fragment, null,
                        React.createElement('div', { className: "border-t border-slate-200 dark:border-slate-700 pt-6" },
                            React.createElement('label', { htmlFor: "docType", className: "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2" }, t('doc_type_label')),
                            React.createElement('select', { id: "docType", value: docType, onChange: (e) => setDocType(e.target.value), className: "w-full p-3 border border-slate-300 dark:border-slate-600 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition bg-white text-black" },
                                Object.keys(DocumentType).map((key) => React.createElement('option', { key: key, value: DocumentType[key] }, t(`doc_type_${key.replace(/[A-Z]/g, (l, i) => i === 0 ? l.toLowerCase() : `_${l.toLowerCase()}`)}`)))
                            )
                        ),
                        React.createElement('div', null,
                             React.createElement('div', { className: "flex justify-between items-center mb-2" },
                                React.createElement('label', { htmlFor: "prompt", className: "block text-sm font-medium text-slate-700 dark:text-slate-300" }, t('prompt_label')),
                                React.createElement('div', { className: "flex items-center gap-2 p-1 bg-white rounded-lg border border-slate-200 dark:border-slate-600" },
                                    React.createElement(GlobeIcon, { className: "w-5 h-5 text-slate-400" }),
                                    React.createElement('select', { value: voiceInputLang, onChange: e => setVoiceInputLang(e.target.value), className: "bg-transparent text-black text-sm focus:outline-none", disabled: isListening },
                                        React.createElement('option', { value: "en" }, "English"), React.createElement('option', { value: "ar" }, "العربية")
                                    )
                                )
                            ),
                             React.createElement('div', { className: "relative" },
                                React.createElement('div', { 'aria-hidden': "true", className: "w-full p-3 border border-slate-300 dark:border-slate-600 rounded-lg shadow-sm bg-white min-h-[9rem] text-black text-base leading-relaxed whitespace-pre-wrap select-none" },
                                  (!prompt && !interimTranscript) && React.createElement('span', { className: "text-slate-400" }, t('prompt_placeholder')),
                                  React.createElement('span', null, prompt),
                                  React.createElement('span', { className: "text-slate-500" }, interimTranscript ? (prompt ? ' ' : '') + interimTranscript : '')
                                ),
                                React.createElement('textarea', { id: "prompt", value: prompt, onChange: e => setPrompt(e.target.value), readOnly: isListening || isLoading, className: "absolute inset-0 w-full h-full p-3 border-none rounded-lg bg-transparent text-transparent caret-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none resize-y min-h-[9rem]" }),
                                React.createElement('button', { onClick: handleListen, disabled: aiDisabled || isLoading, className: `absolute bottom-3 ${language === 'ar' ? 'left-3' : 'right-3'} p-2 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-600 dark:text-slate-200 dark:hover:bg-slate-500'}` },
                                    React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "h-5 w-5", viewBox: "0 0 20 20", fill: "currentColor" },
                                        React.createElement('path', { d: "M7 4a3 3 0 016 0v6a3 3 0 11-6 0V4z" }), React.createElement('path', { d: "M5.5 13a3.5 3.5 0 003.5 3.5h2A3.5 3.5 0 0014.5 13H16a1 1 0 000-2h-1.5a4.5 4.5 0 01-9 0H4a1 1 0 000 2h1.5z" })
                                    )
                                )
                            )
                        ),
                        React.createElement('div', null,
                            React.createElement('label', { className: "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2" }, t('attach_doc_label')),
                             uploadedFile ? (
                                React.createElement('div', { className: "mt-1" },
                                    React.createElement('div', { className: "relative group bg-white dark:bg-slate-800 p-2 rounded-md border border-slate-200 dark:border-slate-700" },
                                        React.createElement('p', { className: "text-sm font-medium text-slate-800 dark:text-slate-200 truncate mb-2 pr-6" }, uploadedFile.name),
                                        React.createElement('div', { className: "aspect-[_210/297] w-full max-w-[100px] mx-auto rounded-sm overflow-hidden shadow flex items-center justify-center bg-white" },
                                            uploadedFile.type.startsWith('image/') ? 
                                            React.createElement('img', { src: `data:${uploadedFile.type};base64,${uploadedFile.base64}`, alt: "Attachment", className: "w-full h-full object-contain" }) :
                                            React.createElement(PdfIcon, { className: "w-16 h-16 text-red-500" })
                                        ),
                                        React.createElement('button', { onClick: () => setUploadedFile(null), className: "absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full leading-none opacity-50 group-hover:opacity-100 hover:bg-red-600 transition-opacity" },
                                            React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "h-4 w-4", fill: "none", viewBox: "0 0 24 24", stroke: "currentColor" }, React.createElement('path', { strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2, d: "M6 18L18 6M6 6l12 12" }))
                                        )
                                    )
                                )
                             ) : (
                                React.createElement('div', { className: "mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 dark:border-slate-600 border-dashed rounded-md bg-white dark:bg-transparent" },
                                    React.createElement('div', { className: "space-y-1 text-center" },
                                        React.createElement('svg', { className: "mx-auto h-12 w-12 text-slate-400 dark:text-slate-500", stroke: "currentColor", fill: "none", viewBox: "0 0 48 48" }, React.createElement('path', { d: "M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" })),
                                        React.createElement('div', { className: "flex text-sm text-slate-500 dark:text-slate-400" },
                                            React.createElement('label', { htmlFor: "file-upload", className: "relative cursor-pointer rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none" },
                                                React.createElement('span', null, t('choose_file_label')),
                                                React.createElement('input', { id: "file-upload", name: "file-upload", type: "file", className: "sr-only", onChange: handleFileChange, accept: "image/png, image/jpeg, application/pdf" })
                                            ),
                                            React.createElement('p', { className: "pr-1" }, t('drag_drop_label'))
                                        ),
                                        React.createElement('p', { className: "text-xs text-slate-500" }, t('file_size_limit_label'))
                                    )
                                )
                             )
                         ),
                         React.createElement('p', { className: "text-xs text-slate-500 dark:text-slate-400" }, t('attach_doc_desc'))
                    )
                ),
                isDocGenerated && React.createElement('button', { onClick: () => setIsPreviewOpen(true), className: "lg:hidden mt-4 w-full flex justify-center items-center p-4 border border-transparent text-base font-medium rounded-lg shadow-lg text-white bg-indigo-600 hover:bg-indigo-700" }, t('view_document_button')),
                React.createElement('div', { className: "mt-auto pt-6 space-y-2" },
                    React.createElement('button', { onClick: () => handleGenerate(), disabled: isLoading || (!prompt && !initialTask) || aiDisabled, className: "w-full flex justify-center items-center p-4 border border-transparent text-base font-medium rounded-lg shadow-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed transition-colors" },
                        isLoading ? React.createElement(React.Fragment, null, React.createElement('svg', { className: "animate-spin -ml-1 mr-3 h-5 w-5 text-white", xmlns: "http://www.w3.org/2000/svg", fill: "none", viewBox: "0 0 24 24" }, React.createElement('circle', { className: "opacity-25", cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "4" }), React.createElement('path', { className: "opacity-75", fill: "currentColor", d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" })), t('generate_button_loading')) : t('generate_button')
                    ),
                    React.createElement('div', { className: "hidden lg:flex flex-col space-y-2" },
                         React.createElement('button', { onClick: handleSaveToStore, disabled: isLoading || !isDocGenerated || isSavingToStore, className: "w-full flex justify-center items-center p-4 border border-yellow-500 text-base font-medium rounded-lg shadow-lg text-yellow-600 bg-yellow-50 hover:bg-yellow-100 dark:text-yellow-300 dark:bg-yellow-500/10 dark:hover:bg-yellow-500/20 disabled:opacity-50 transition-colors" }, isSavingToStore ? t('saving_to_store') : React.createElement(React.Fragment, null, React.createElement(ArchiveBoxIcon, { className: "h-5 w-5 mr-2" }), t('save_to_store_button'))),
                         React.createElement('button', { onClick: handleSendClick, disabled: isLoading || !isDocGenerated || isSending, className: "w-full flex justify-center items-center p-4 border border-indigo-500 text-base font-medium rounded-lg shadow-lg text-indigo-600 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-300 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 disabled:opacity-50 transition-colors" }, isSending ? t('sending') : React.createElement(React.Fragment, null, React.createElement(SendIcon, { className: "h-5 w-5 mr-2" }), t('send_to_users'))),
                        React.createElement('button', { onClick: handleSaveToDrive, disabled: isLoading || !isDocGenerated || isSavingToDrive, className: "w-full flex justify-center items-center p-4 border border-blue-500 text-base font-medium rounded-lg shadow-lg text-blue-600 bg-blue-50 hover:bg-blue-100 dark:text-blue-300 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 disabled:opacity-50 transition-colors" }, isSavingToDrive ? t('saving_generated_to_drive') : React.createElement(React.Fragment, null, React.createElement(GoogleDriveIcon, { className: "h-5 w-5 mr-2" }), t('save_generated_to_drive'))),
                        React.createElement('button', { onClick: handleExportPDF, disabled: isLoading || !isDocGenerated, className: "w-full flex justify-center items-center p-4 border border-green-500 text-base font-medium rounded-lg shadow-lg text-green-600 bg-green-50 hover:bg-green-100 dark:text-green-300 dark:bg-green-500/10 dark:hover:bg-green-500/20 disabled:opacity-50 transition-colors" }, React.createElement('svg', { xmlns: "http://www.w3.org/2000/svg", className: "h-5 w-5 ml-2", viewBox: "0 0 20 20", fill: "currentColor" }, React.createElement('path', { fillRule: "evenodd", d: "M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z", clipRule: "evenodd" })), t('export_pdf_button')),
                        React.createElement('button', { onClick: handlePrint, disabled: isLoading || !isDocGenerated, className: "w-full flex justify-center items-center p-4 border border-purple-500 text-base font-medium rounded-lg shadow-lg text-purple-600 bg-purple-50 hover:bg-purple-100 dark:text-purple-300 dark:bg-purple-500/10 dark:hover:bg-purple-500/20 disabled:opacity-50 transition-colors" }, React.createElement(PrintIcon, { className: "h-5 w-5 ml-2" }), t('print_button'))
                    ),
                     React.createElement('button', { onClick: handleReset, disabled: isLoading, className: "w-full flex justify-center items-center p-4 border border-slate-300 dark:border-slate-600 text-base font-medium rounded-lg shadow-lg text-slate-700 bg-white hover:bg-slate-100 dark:text-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 focus:outline-none disabled:opacity-50 transition-colors" }, t('reset_button'))
                )
            ),
             React.createElement('div', { id: "generator-scroll-container", className: "hidden lg:flex flex-grow w-full lg:w-2/3 xl:w-3/4 p-4 md:p-8 bg-white dark:bg-slate-800 items-start justify-center overflow-auto", ref: scaleContainerRef },
                React.createElement('div', { style: { height: `${1754 * scale}px`, width: `${1240 * scale}px` } },
                    React.createElement('div', { style: { transform: `scale(${scale})`, transformOrigin: 'top center', width: '1240px', height: '1754px' } },
                        React.createElement(DocumentPreview, { ref: docPreviewRef, doc: generatedDoc, isLoading: isLoading, error: error })
                    )
                )
            ),
            isPreviewOpen && React.createElement('div', { className: "lg:hidden fixed inset-0 z-50 bg-white dark:bg-slate-800 flex flex-col animate-fade-in" },
                React.createElement('div', { className: "flex-shrink-0 bg-white dark:bg-slate-900 p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center text-slate-800 dark:text-white" },
                    React.createElement('h2', { className: "font-bold text-lg" }, t('doc_preview_title')),
                    React.createElement('button', { onClick: () => setIsPreviewOpen(false), className: "p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700" }, React.createElement(CancelIcon, { className: "w-6 h-6" }))
                ),
                React.createElement('div', { className: "flex-grow overflow-auto p-2 flex items-start justify-center", ref: scaleContainerRef },
                    React.createElement('div', { style: { height: `${1754 * scale}px`, width: `${1240 * scale}px` } },
                        React.createElement('div', { style: { transform: `scale(${scale})`, transformOrigin: 'top center', width: '1240px', height: '1754px' } },
                            React.createElement(DocumentPreview, { ref: docPreviewRef, doc: generatedDoc, isLoading: isLoading, error: error })
                        )
                    )
                ),
                React.createElement('div', { className: "flex-shrink-0 bg-white dark:bg-slate-900 p-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap justify-center items-center gap-2" },
                    React.createElement('button', { onClick: () => handleSaveToStore(false), disabled: isLoading || !isDocGenerated || isSavingToStore, className: "flex-1 flex justify-center items-center gap-2 p-3 text-sm font-medium rounded-lg text-white bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50" }, t('save_to_store_button')),
                    React.createElement('button', { onClick: handleSendClick, disabled: isLoading || !isDocGenerated || isSending, className: "flex-1 flex justify-center items-center gap-2 p-3 text-sm font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50" }, t('send_to_users')),
                    React.createElement('button', { onClick: handleSaveToDrive, disabled: isLoading || !isDocGenerated || isSavingToDrive, className: "flex-1 flex justify-center items-center gap-2 p-3 text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50" }, t('save_generated_to_drive')),
                    React.createElement('button', { onClick: handleExportPDF, disabled: isLoading || !isDocGenerated, className: "flex-1 flex justify-center items-center gap-2 p-3 text-sm font-medium rounded-lg text-white bg-green-600 hover:bg-green-700 disabled:opacity-50" }, t('export_pdf_button')),
                    React.createElement('button', { onClick: handlePrint, disabled: isLoading || !isDocGenerated, className: "flex-1 flex justify-center items-center gap-2 p-3 text-sm font-medium rounded-lg text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50" }, t('print_button'))
                )
            ),
            showSendModal && React.createElement(SendDocumentModal, { doc: savedDocument || { name: 'New Document' }, onClose: () => setShowSendModal(false), onSend: handleSendToRecipients })
        )
    );
};

export default DocumentGeneratorApp;
