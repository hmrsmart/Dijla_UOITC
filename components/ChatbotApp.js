
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { ChatBotIcon, SendIcon, CloseIcon, MicrophoneIcon, StopIcon } from './icons.js';

// --- Audio Encoding & Decoding Utilities ---
function encode(bytes) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data, ctx, sampleRate, numChannels) {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createBlob(data) {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

async function callGeminiStreamProxy(body, onChunk) {
    const apiResponse = await fetch('/api/gemini/generateContentStream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });

    if (!apiResponse.ok) {
        let responseData = {};
        try {
            responseData = await apiResponse.json();
        } catch (e) {}
        if (responseData.error === 'AI_NOT_CONFIGURED') {
            throw new Error('AI_NOT_CONFIGURED');
        }
        throw new Error(responseData.error || responseData.message || "An unknown error occurred at the proxy.");
    }

    if (!apiResponse.body) {
        throw new Error("Streaming response body is unavailable.");
    }

    const reader = apiResponse.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const event of events) {
            const lines = event.split('\n');
            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const jsonStr = line.slice(6).trim();
                if (!jsonStr) continue;
                const payload = JSON.parse(jsonStr);
                if (payload.error) {
                    if (payload.error === 'AI_NOT_CONFIGURED') {
                        throw new Error('AI_NOT_CONFIGURED');
                    }
                    throw new Error(payload.error);
                }
                if (payload.done) {
                    return;
                }
                onChunk(payload);
            }
        }
    }
}

// --- Tool Definitions ---

const navigateToAppFunctionDeclaration = {
    name: 'navigate_to_app',
    parameters: {
        type: 'OBJECT',
        description: 'Navigate the user to a specific section and optionally start a task.',
        properties: {
            app_id: {
                type: 'STRING',
                description: 'The ID of the section to navigate to: scanner, generator, workflow, employees, messaging, home.',
            },
            app_params: {
                type: 'STRING',
                description: 'Optional: Specific instruction for the app. For generator: subject. For scanner: "start_camera". For employees: "search term". For messaging: "Name: Message".',
            },
            use_context: {
                type: 'BOOLEAN',
                description: 'If true, use the currently viewed item (like an open document) as a context/attachment for the target app.',
            }
        },
        required: ['app_id'],
    },
};

const queryEmployeesFunctionDeclaration = {
    name: 'query_employees',
    parameters: {
        type: 'OBJECT',
        description: 'Query the employee database with specific filters. Use this when the user asks for personnel records based on criteria like department, position, salary, or join date.',
        properties: {
            name: { type: 'STRING', description: 'Partial name match' },
            department: { type: 'STRING', description: 'Department name' },
            position: { type: 'STRING', description: 'Job title/position' },
            min_salary: { type: 'NUMBER', description: 'Minimum salary threshold' },
            max_salary: { type: 'NUMBER', description: 'Maximum salary threshold' },
            min_hire_date: { type: 'STRING', description: 'Minimum hire date (YYYY-MM-DD)' },
            max_hire_date: { type: 'STRING', description: 'Maximum hire date (YYYY-MM-DD)' },
            sort_by: { type: 'STRING', description: 'Field to sort by: name, salary, hire_date' },
            sort_order: { type: 'STRING', description: 'ASC or DESC' }
        },
    },
};

const openDocumentStoreFunctionDeclaration = {
    name: 'open_document_store',
    parameters: {
        type: 'OBJECT',
        description: 'Open the user\'s document store (gallery) where they can see their saved files.',
        properties: {},
    },
};

const chatbotTools = [{
    functionDeclarations: [
        navigateToAppFunctionDeclaration,
        queryEmployeesFunctionDeclaration,
        openDocumentStoreFunctionDeclaration
    ]
}];

const ChatbotApp = ({ onNavigate, onGalleryOpen, currentContext }) => {
  const { t } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  
  const messagesEndRef = useRef(null);
  
  const liveSessionRef = useRef(null);
  const audioContextsRef = useRef({ input: null, output: null });
  const audioNodesRef = useRef({ source: null, processor: null });
  const audioSourcesRef = useRef(new Set());
  const nextStartTimeRef = useRef(0);
  const userStreamRef = useRef(null);
  
  const pendingActionRef = useRef(null);
  const isTurnCompleteRef = useRef(false);

  const initialGreeting = "السلام عليكم أني دجلة، مساعدك الذكي في Smart UOITC. اسألني أي شيء عن الجامعة، مستنداتك، أو القوانين العراقية.";

  const getBaseSystemInstruction = () => `أنت "دجلة" (Dijlah)، المساعد الذكي الرسمي لجامعة تكنولوجيا المعلومات والاتصالات (UOITC) في تطبيق "Smart UOITC".

**الهوية والتدريب:**
- عندما يتم سؤالك عن من قام بتدريبك او كيف تم تدريبك دائما تجيب بانه تم تدريبك من قبل الفريق الفني لشعبة المدن الذكية في جامعة تكنولوجيا المعلومات والاتصالات وباشراف مباشر من قبل رئيس الجامعة الاستاذ الدكتور محسن البكري.
- لقد تم تدريبك على القوانين والتشريعات العراقية النافذة بالاضافة الى المراسلات والكتب الرسمية للدوائر والمؤسسات العراقية ومجموعة متنوعات من مقاطع الصوت باللهجة العراقية.

**القدرات التشغيلية:**
لديك القدرة على تنفيذ المهام مباشرة للمستخدم عبر واجهة التطبيق "Smart UOITC":
- للبحث عن موظفين أو عرض بيانات الموظفين بناءً على معايير: استخدم أداة "query_employees".
- لإنشاء كتاب رسمي: استخدم أداة "navigate_to_app" مع app_id="generator".
- **مهم جداً:** إذا طلب المستخدم "تحضير إجابة" أو "كتابة رد" أو "تلخيص" للمستند الذي يشاهده حالياً في Store، استخدم أداة "navigate_to_app" مع app_id="generator" وضبط "use_context=true".
- لفتح الكاميرا والمسح: استخدم app_id="scanner" و app_params="start_camera".
- لمراسلة شخص: استخدم app_id="messaging" و app_params="اسم الشخص: نص الرسالة".
- لفتح المخزن: استخدم أداة "open_document_store".

**الأسلوب:**
أنت ذكر، تتحدث دائماً باللهجة العراقية البغدادية بأسلوب مهذب ومثقف.
يجب أن تبدأ المحادثة دائماً بـ: "${initialGreeting}"`;

  const getInstructionWithContext = useCallback(() => {
    let contextStr = `\n\nالسياق الحالي للمستخدم:\n- الصفحة المفتوحة: ${currentContext.activeApp}`;
    if (currentContext.viewingDocument) {
      contextStr += `\n- المستند المعروض حالياً: ${currentContext.viewingDocument.name} (ID: ${currentContext.viewingDocument.id})`;
    }
    return getBaseSystemInstruction() + contextStr;
  }, [currentContext]);

  useEffect(() => {
    setMessages([
        { 
            role: 'model', 
            parts: [{ text: `${t('chatbot_welcome_title')}\n${t('chatbot_welcome_desc')}` }], 
            timestamp: new Date() 
        }
    ]);
  }, [t]);

  useEffect(() => {
    if (isOpen) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const cleanupVoice = useCallback(() => {
    if (audioNodesRef.current.processor) {
        try { audioNodesRef.current.processor.disconnect(); } catch (e) {}
        audioNodesRef.current.processor = null;
    }
    if (audioNodesRef.current.source) {
        try { audioNodesRef.current.source.disconnect(); } catch (e) {}
        audioNodesRef.current.source = null;
    }
    if (liveSessionRef.current) {
        try { liveSessionRef.current.onclose = null; liveSessionRef.current.onerror = null; liveSessionRef.current.close(); } catch (e) {}
        liveSessionRef.current = null;
    }
    if (userStreamRef.current) {
        userStreamRef.current.getTracks().forEach(track => track.stop());
        userStreamRef.current = null;
    }
    if (audioContextsRef.current.input) { try { audioContextsRef.current.input.close(); } catch (e) {} audioContextsRef.current.input = null; }
    if (audioContextsRef.current.output) { try { audioContextsRef.current.output.close(); } catch (e) {} audioContextsRef.current.output = null; }
    audioSourcesRef.current.forEach(source => { try { source.stop(); } catch(e) {} });
    audioSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsVoiceActive(false);
    setIsLoading(false);
    pendingActionRef.current = null;
    isTurnCompleteRef.current = false;
  }, []);

  const executePendingAction = useCallback(() => {
    if (pendingActionRef.current) {
        const action = pendingActionRef.current;
        pendingActionRef.current = null;
        // Small delay to ensure the user hears/sees the confirmation before navigation
        setTimeout(() => {
            if (isVoiceActive) cleanupVoice();
            setIsOpen(false);
            action();
        }, 1200);
    }
  }, [cleanupVoice, isVoiceActive]);

  const handleToolCall = useCallback(async (fc, voiceMode = false) => {
    const action = () => {
        if (fc.name === 'navigate_to_app') {
            const payload = fc.args.use_context ? { 
                app_params: fc.args.app_params, 
                use_context: true 
            } : fc.args.app_params;
            
            if (onNavigate) onNavigate(fc.args.app_id, payload);
        } else if (fc.name === 'query_employees') {
            if (onNavigate) onNavigate('employees', fc.args);
        } else if (fc.name === 'open_document_store') {
            if (onGalleryOpen) onGalleryOpen();
        }
    };
    if (voiceMode) {
        pendingActionRef.current = action;
    } else {
        // For text mode, we store it and execute it after the text response is rendered
        pendingActionRef.current = action;
    }
    return "ok";
  }, [onNavigate, onGalleryOpen]);

  const startVoiceConversation = async () => {
    try {
        setError(null);
        setIsLoading(true);
        setIsVoiceActive(true);
        pendingActionRef.current = null;
        isTurnCompleteRef.current = false;

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        userStreamRef.current = stream;

        const inputCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
        const outputCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
        audioContextsRef.current = { input: inputCtx, output: outputCtx };

        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
        const ws = new WebSocket(`${protocol}://${window.location.host}/api/gemini/live`);
        liveSessionRef.current = ws;

        ws.onopen = () => {
            ws.send(JSON.stringify({
                type: 'start',
                systemInstruction: getInstructionWithContext(),
            }));
        };

        ws.onmessage = async (event) => {
            let msg;
            try {
                msg = JSON.parse(event.data);
            } catch (e) {
                return;
            }

            if (msg.type === 'ready') {
                const source = inputCtx.createMediaStreamSource(stream);
                const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
                audioNodesRef.current = { source, processor: scriptProcessor };
                scriptProcessor.onaudioprocess = (e) => {
                    if (ws.readyState !== WebSocket.OPEN) return;
                    const inputData = e.inputBuffer.getChannelData(0);
                    const pcmBlob = createBlob(inputData);
                    ws.send(JSON.stringify({
                        type: 'audio',
                        audio: pcmBlob.data,
                        mimeType: pcmBlob.mimeType,
                    }));
                };
                source.connect(scriptProcessor);
                scriptProcessor.connect(inputCtx.destination);
                setIsLoading(false);
            } else if (msg.type === 'turnComplete') {
                isTurnCompleteRef.current = true;
                if (audioSourcesRef.current.size === 0) executePendingAction();
            } else if (msg.type === 'toolCall' && Array.isArray(msg.functionCalls)) {
                const functionResponses = [];
                for (const fc of msg.functionCalls) {
                    const result = await handleToolCall(fc, true);
                    functionResponses.push({ id: fc.id, name: fc.name, response: { result } });
                }
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({ type: 'toolResponse', functionResponses }));
                }
            } else if (msg.type === 'audio' && msg.data) {
                isTurnCompleteRef.current = false;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
                const audioBuffer = await decodeAudioData(decode(msg.data), outputCtx, 24000, 1);
                const source = outputCtx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(outputCtx.destination);
                source.addEventListener('ended', () => {
                    audioSourcesRef.current.delete(source);
                    if (audioSourcesRef.current.size === 0 && isTurnCompleteRef.current) executePendingAction();
                });
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += audioBuffer.duration;
                audioSourcesRef.current.add(source);
            } else if (msg.type === 'interrupted') {
                audioSourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
                audioSourcesRef.current.clear();
                nextStartTimeRef.current = 0;
                pendingActionRef.current = null;
            } else if (msg.type === 'error') {
                setError(msg.code === 'AI_NOT_CONFIGURED' ? t('ai_not_configured') : "تحدث خطأ في الاتصال الصوتي.");
                cleanupVoice();
            }
        };

        ws.onerror = () => {
            setError("تحدث خطأ في الاتصال الصوتي.");
            cleanupVoice();
        };

        ws.onclose = () => {
            cleanupVoice();
        };
    } catch (err) {
        setError("تعذر الوصول للميكروفون.");
        cleanupVoice();
    }
  };

  const handleSend = useCallback(async () => {
    if (!input.trim() || isLoading) return;
    const userMessage = { role: 'user', parts: [{ text: input.trim() }], timestamp: new Date() };
    const currentMessages = [...messages, userMessage];
    setMessages(currentMessages);
    setInput('');
    setIsLoading(true);
    setError(null);

    let streamedText = '';
    const collectedFunctionCalls = [];
    let hasInsertedStreamMessage = false;

    try {
        const body = {
            model: 'gemini-4-hydrogen',
            contents: currentMessages.map(m => ({ role: m.role, parts: m.parts })),
            config: { systemInstruction: getInstructionWithContext(), tools: chatbotTools },
        };

        await callGeminiStreamProxy(body, (chunk) => {
            if (Array.isArray(chunk.functionCalls)) {
                collectedFunctionCalls.push(...chunk.functionCalls);
            }

            const chunkTextParts = chunk.candidates?.[0]?.content?.parts
                ?.filter(p => typeof p.text === 'string')
                .map(p => p.text) || [];
            const chunkText = chunkTextParts.length > 0 ? chunkTextParts.join('') : (chunk.text || '');

            if (chunkText) {
                streamedText += chunkText;
                if (!hasInsertedStreamMessage) {
                    hasInsertedStreamMessage = true;
                    setMessages(prev => [...prev, { role: 'model', parts: [{ text: streamedText }], timestamp: new Date() }]);
                } else {
                    setMessages(prev => {
                        const updated = [...prev];
                        updated[updated.length - 1] = { ...updated[updated.length - 1], parts: [{ text: streamedText }] };
                        return updated;
                    });
                }
            }
        });

        for (const fc of collectedFunctionCalls) {
            await handleToolCall(fc, false);
        }

        const finalText = streamedText.trim() || "تدلل عيني، تم القيام بالمطلوب.";
        if (!hasInsertedStreamMessage) {
            setMessages(prev => [...prev, { role: 'model', parts: [{ text: finalText }], timestamp: new Date() }]);
        } else if (!streamedText.trim()) {
            setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { ...updated[updated.length - 1], parts: [{ text: finalText }] };
                return updated;
            });
        }

        if (pendingActionRef.current) {
            executePendingAction();
        }
    } catch (err) {
        if (hasInsertedStreamMessage) {
            setMessages(prev => prev.slice(0, -1));
        }
        setError(err.message === 'AI_NOT_CONFIGURED' ? t('ai_not_configured') : 'حدث خطأ. يرجى المحاولة مرة أخرى.');
    } finally { setIsLoading(false); }
  }, [input, isLoading, messages, t, getInstructionWithContext, handleToolCall, executePendingAction]);

  const handleKeyDown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } };

  const onMouseDown = (e) => {
    setDragging(true);
    dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };
  const onMouseMove = useCallback((e) => { if (dragging) setPosition({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y }); }, [dragging]);
  const onMouseUp = () => setDragging(false);

  useEffect(() => {
    if (dragging) { window.addEventListener('mousemove', onMouseMove); window.addEventListener('mouseup', onMouseUp); }
    else { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); }
    return () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); };
  }, [dragging, onMouseMove]);

  return (
    React.createElement('div', { className: "fixed bottom-4 right-4 z-[100] flex flex-col items-end pointer-events-none" },
        isOpen && (
            React.createElement('div', { 
                className: "mb-4 w-[90vw] sm:w-96 h-[500px] max-h-[80vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700 animate-fade-in pointer-events-auto",
                style: { transform: `translate(${position.x}px, ${position.y}px)`, transition: dragging ? 'none' : 'transform 0.1s ease-out' }
            },
                React.createElement('div', { onMouseDown: onMouseDown, className: "bg-gradient-to-r from-teal-500 to-teal-600 p-4 flex justify-between items-center text-white shrink-0 cursor-move select-none" },
                    React.createElement('div', { className: "flex items-center gap-2 pointer-events-none" },
                        React.createElement('div', { className: "bg-white/20 p-1.5 rounded-full" }, React.createElement(ChatBotIcon, { className: "w-5 h-5 text-white" })),
                        React.createElement('h3', { className: "font-bold text-lg" }, "دجلة - مساعدك الذكي")
                    ),
                    React.createElement('div', { className: "flex items-center gap-2" },
                        React.createElement('button', { onClick: (e) => { e.stopPropagation(); isVoiceActive ? cleanupVoice() : startVoiceConversation(); }, className: `p-2 rounded-full transition-colors ${isVoiceActive ? 'bg-red-500 animate-pulse' : 'hover:bg-white/20'}` , title: isVoiceActive ? "إيقاف الصوت" : "بدء المحادثة الصوتية" },
                            isVoiceActive ? React.createElement(StopIcon, { className: "w-5 h-5 text-white" }) : React.createElement(MicrophoneIcon, { className: "w-5 h-5 text-white" })
                        ),
                        React.createElement('button', { onClick: (e) => { e.stopPropagation(); if (isVoiceActive) cleanupVoice(); setIsOpen(false); }, className: "p-1 hover:bg-white/20 rounded-full transition-colors" }, React.createElement(CloseIcon, { className: "w-6 h-6" }))
                    )
                ),
                React.createElement('div', { id: "chatbot-scroll-container", className: "flex-grow overflow-y-auto p-4 space-y-4 bg-white dark:bg-slate-900 relative" },
                    isVoiceActive ? (
                        React.createElement('div', { className: "absolute inset-0 flex flex-col items-center justify-center bg-teal-50/95 dark:bg-slate-900/95 z-20 animate-fade-in" },
                            React.createElement('div', { className: "w-32 h-32 rounded-full bg-teal-500/20 flex items-center justify-center relative" },
                                React.createElement('div', { className: "absolute inset-0 rounded-full bg-teal-500/10 animate-ping" }),
                                React.createElement(MicrophoneIcon, { className: "w-16 h-16 text-teal-600 dark:text-teal-400 z-10" })
                            ),
                            React.createElement('p', { className: "mt-6 text-teal-800 dark:text-teal-400 font-bold text-xl" }, "دجلة يستمع..."),
                            React.createElement('p', { className: "mt-2 text-teal-600/70 dark:text-teal-400/50 text-sm" }, "تحدث الآن باللهجة العراقية"),
                            React.createElement('button', { onClick: cleanupVoice, className: "mt-10 px-8 py-2.5 bg-red-500 text-white rounded-full hover:bg-red-600 shadow-lg font-bold" }, "إيقاف المحادثة الصوتية")
                        )
                    ) : null,
                    messages.map((msg, index) => (
                        React.createElement('div', { key: index, className: `flex items-start gap-2 ${msg.role === 'user' ? 'justify-end' : ''}` },
                            msg.role === 'model' && React.createElement('div', { className: "w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center flex-shrink-0" }, React.createElement(ChatBotIcon, { className: "w-5 h-5 text-teal-600 dark:text-teal-400" })),
                            React.createElement('div', { className: `max-w-[85%] p-3 rounded-2xl text-sm shadow-sm ${msg.role === 'user' ? 'bg-teal-600 text-white rounded-br-none' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-none border border-slate-100 dark:border-slate-700'}` },
                                React.createElement('p', { className: "whitespace-pre-wrap leading-relaxed" }, msg.parts[0].text)
                            )
                        )
                    )),
                    isLoading && !isVoiceActive && (
                        React.createElement('div', { className: "flex items-start gap-2" },
                            React.createElement('div', { className: "w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center flex-shrink-0" }, React.createElement(ChatBotIcon, { className: "w-5 h-5 text-teal-600 dark:text-teal-400" })),
                            React.createElement('div', { className: "p-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700" },
                                React.createElement('div', { className: "flex items-center gap-1.5" },
                                    React.createElement('div', { className: "w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]" }),
                                    React.createElement('div', { className: "w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]" }),
                                    React.createElement('div', { className: "w-2 h-2 bg-slate-400 rounded-full animate-bounce" })
                                )
                            )
                        )
                    ),
                    error && React.createElement('div', { className: "text-center text-red-500 text-xs bg-red-50 dark:bg-red-900/20 p-2 rounded-lg mx-4" }, error),
                    React.createElement('div', { ref: messagesEndRef })
                ),
                React.createElement('div', { className: "p-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0" },
                    React.createElement('div', { className: "relative flex items-end gap-2" },
                        React.createElement('textarea', { value: input, onChange: e => setInput(e.target.value), onKeyDown: handleKeyDown, placeholder: t('chatbot_placeholder'), className: 'flex-grow bg-slate-50 dark:bg-slate-900 rounded-xl p-3 text-sm text-black dark:text-white border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none max-h-32 min-h-[44px]', rows: "1", disabled: isLoading || isVoiceActive }),
                        React.createElement('button', { onClick: handleSend, disabled: isLoading || !input.trim() || isVoiceActive, className: "p-3 rounded-xl bg-teal-600 text-white hover:bg-teal-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 transition-colors" }, React.createElement(SendIcon, { className: "w-5 h-5" }))
                    )
                )
            )
        ),
        React.createElement('button', { onClick: () => setIsOpen(!isOpen), className: `w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 transform hover:scale-110 pointer-events-auto ${isOpen ? 'bg-slate-600 hover:bg-slate-700' : 'bg-teal-600 hover:bg-teal-700 animate-bounce'}` },
            isOpen ? React.createElement(CloseIcon, { className: "w-6 h-6 text-white" }) : React.createElement(ChatBotIcon, { className: "w-8 h-8 text-white" })
        )
    )
  );
};

export default ChatbotApp;
