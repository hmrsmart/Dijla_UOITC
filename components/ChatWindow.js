import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import { useWebSocket } from '../contexts/WebSocketContext.js';
import Spinner from './Spinner.js';
import { 
    SendIcon, ArrowLeftIcon, FileIcon, CloseIcon, 
    MicrophoneIcon, MicrophoneFilledIcon, PlayIcon, PauseIcon, 
    CheckIcon, DoubleCheckIcon, SearchIcon, MenuIcon, SmileyIcon, 
    PlusIcon, CameraIcon, DocumentScannerIcon, GalleryIcon 
} from './icons.js';

const StatusTicks = ({ message, userId }) => {
    if (message.senderId !== userId) return null;
    const isRead = message.readBy && message.readBy.length > 1;
    return (
        React.createElement('span', { className: `ml-1 inline-flex ${isRead ? 'text-[#53bdeb]' : 'text-[#8696a0]'}` },
            isRead || message.id ? React.createElement(DoubleCheckIcon, { className: "w-4 h-4" }) : React.createElement(CheckIcon, { className: "w-4 h-4" })
        )
    );
};

const AttachmentMenu = ({ onSelect }) => {
    const items = [
        { icon: DocumentScannerIcon, label: "Document", color: "bg-indigo-500", type: "document" },
        { icon: GalleryIcon, label: "Photos & Videos", color: "bg-purple-500", type: "gallery" },
        { icon: CameraIcon, label: "Camera", color: "bg-pink-500", type: "camera" },
        { icon: FileIcon, label: "File", color: "bg-blue-500", type: "file" }
    ];

    return (
        React.createElement('div', { className: "absolute bottom-20 left-2 bg-white dark:bg-[#233138] rounded-xl shadow-lg p-3 flex flex-col gap-3 z-50 animate-fade-in w-52" },
            items.map((item, idx) => (
                React.createElement('button', {
                    key: idx,
                    onClick: () => onSelect(item.type),
                    className: "flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-[#111b21] rounded-lg transition-colors group text-left"
                },
                    React.createElement('div', { className: `w-12 h-12 rounded-full ${item.color} flex items-center justify-center text-white shadow-sm` },
                        React.createElement(item.icon, { className: "w-6 h-6" })
                    ),
                    React.createElement('span', { className: "text-[#111b21] dark:text-[#e9edef] text-base font-medium" }, item.label)
                )
            ))
        )
    );
}

const ChatWindow = ({ id, conversationId, onBack, onNewMessage }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const { sendMessage } = useWebSocket();
    const [messages, setMessages] = useState([]);
    const [conversation, setConversation] = useState(null);
    const [newMessage, setNewMessage] = useState('');
    const [fileToSend, setFileToSend] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
    
    // Voice message states
    const [isRecording, setIsRecording] = useState(false);
    const [recordedAudioBlob, setRecordedAudioBlob] = useState(null);
    const audioChunksRef = useRef([]);
    const [mediaRecorder, setMediaRecorder] = useState(null);
    const [recordingTime, setRecordingTime] = useState(0);
    const recordingTimerRef = useRef(null);
    const mimeTypeRef = useRef('');

    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const currentPlayingAudioRef = useRef(null);

    const messagesEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            const scrollHeight = textarea.scrollHeight;
            const maxHeight = 100; 
            
            if (scrollHeight > maxHeight) {
                textarea.style.height = `${maxHeight}px`;
                textarea.style.overflowY = 'auto';
            } else {
                textarea.style.height = `${scrollHeight}px`;
                textarea.style.overflowY = 'hidden';
            }
        }
    }, [newMessage]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    };

    const fetchMessages = useCallback(async () => {
        if (!conversationId || !profile) return;
        setIsLoading(true);
        try {
            const response = await fetch(`/api/conversations/${conversationId}?userId=${profile.id}`);
            if (!response.ok) throw new Error('Failed to fetch messages');
            const data = await response.json();
            setMessages(data.messages);
            setConversation(data.conversation);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }, [conversationId, profile]);

    useEffect(() => {
        fetchMessages();
    }, [fetchMessages]);

    useEffect(() => {
        if (!isLoading) {
            scrollToBottom();
        }
    }, [messages, isLoading]);
    
    useEffect(() => {
        if (!profile) return;
        const channel = new BroadcastChannel('message-channel');
        const handleMessage = (event) => {
            if (event.data.type === 'NEW_MESSAGE' && event.data.payload.conversationId === conversationId) {
                const receivedMessage = event.data.payload.message;
                if (receivedMessage) {
                    setMessages(prev => {
                        if (prev.some(m => m.id === receivedMessage.id)) {
                            return prev;
                        }
                        return [...prev, receivedMessage];
                    });
                    onNewMessage(receivedMessage);
                }
            }
        };
        channel.addEventListener('message', handleMessage);
        return () => {
            channel.removeEventListener('message', handleMessage);
            channel.close();
        };
    }, [conversationId, onNewMessage, profile]);
    
    const handleFileSelect = (event) => {
        const file = event.target.files?.[0];
        if (file) {
            setFileToSend(file);
            setRecordedAudioBlob(null);
            setIsAttachMenuOpen(false);
        }
        if(event.target) {
            event.target.value = null;
        }
    };

    const handleAttachmentSelect = (type) => {
        if (type === 'camera') {
            alert("Camera feature integration pending. Opening file picker.");
        }
        fileInputRef.current?.click();
        setIsAttachMenuOpen(false);
    };
    
    const getSupportedMimeType = () => {
        const types = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4',
            'audio/ogg',
            'audio/wav'
        ];
        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) {
                return type;
            }
        }
        return '';
    };

    const startRecording = async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            alert(t('voice_input_unsupported'));
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mimeType = getSupportedMimeType();
            mimeTypeRef.current = mimeType;
            
            const options = mimeType ? { mimeType } : {};
            const recorder = new MediaRecorder(stream, options);
            
            setMediaRecorder(recorder);
            audioChunksRef.current = [];
            setRecordedAudioBlob(null);
            setIsRecording(true);
            setRecordingTime(0);

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            recorder.onstop = () => {
                const blobType = mimeTypeRef.current || 'audio/webm';
                const audioBlob = new Blob(audioChunksRef.current, { type: blobType });
                if (audioBlob.size > 0) {
                    const url = URL.createObjectURL(audioBlob);
                    setRecordedAudioBlob(url);
                }
                
                stream.getTracks().forEach((track) => track.stop());
                setIsRecording(false);
                clearInterval(recordingTimerRef.current);
            };

            recorder.start();
            recordingTimerRef.current = setInterval(() => {
                setRecordingTime((prev) => prev + 1);
            }, 1000);
        } catch (err) {
            console.error('Error accessing microphone:', err);
            alert('Could not access microphone.');
            setIsRecording(false);
            clearInterval(recordingTimerRef.current);
        }
    };

    const cancelRecording = () => {
        if (mediaRecorder && isRecording) {
            mediaRecorder.stop();
        }
        setRecordedAudioBlob(null);
        audioChunksRef.current = [];
        setIsRecording(false);
        setRecordingTime(0);
        clearInterval(recordingTimerRef.current);
        if (currentPlayingAudioRef.current) {
            currentPlayingAudioRef.current.pause();
            currentPlayingAudioRef.current = null;
            setIsPlayingAudio(false);
        }
    };

    const formatRecordingTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    };

    const handlePlayAudioMessage = async (audioUrl, audioElement) => {
        if (currentPlayingAudioRef.current && currentPlayingAudioRef.current !== audioElement) {
            currentPlayingAudioRef.current.pause();
        }
        currentPlayingAudioRef.current = audioElement;
        
        try {
            if (audioElement.paused) {
                await audioElement.play();
                setIsPlayingAudio(true);
            } else {
                audioElement.pause();
                setIsPlayingAudio(false);
            }
        } catch (error) {
            console.error("Error playing audio:", error);
            setIsPlayingAudio(false);
        }

        audioElement.onended = () => {
            setIsPlayingAudio(false);
            currentPlayingAudioRef.current = null;
        };
        audioElement.onpause = () => {
             if (currentPlayingAudioRef.current === audioElement) {
                 setIsPlayingAudio(false);
             }
        };
    };

    const handleSend = async () => {
        if ((!newMessage.trim() && !fileToSend && !recordedAudioBlob) || !profile) return;
        setIsSending(true);

        const formData = new FormData();
        formData.append('senderId', profile.id);
        formData.append('senderName', profile.name);
        
        if (newMessage.trim()) {
            formData.append('text', newMessage.trim());
        }
        
        if (fileToSend) {
            formData.append('attachment', fileToSend);
        } else if (recordedAudioBlob) {
            const audioBlob = await fetch(recordedAudioBlob).then(r => r.blob());
            const mimeType = mimeTypeRef.current || 'audio/webm';
            const extension = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('wav') ? 'wav' : 'webm';
            formData.append('attachment', audioBlob, `voice_message_${new Date().getTime()}.${extension}`);
        }

        try {
            const response = await fetch(`/api/conversations/${conversationId}/messages`, {
                method: 'POST',
                body: formData
            });
            if (!response.ok) throw new Error('Failed to send message');
            const sentMessage = await response.json();
            
            setMessages(prev => [...prev, sentMessage]);
            onNewMessage(sentMessage);
            setNewMessage('');
            setFileToSend(null);
            setRecordedAudioBlob(null);
            cancelRecording(); 

        } catch (error) {
            console.error(error);
        } finally {
            setIsSending(false);
        }
    };
    
    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };
    
    const otherParticipant = conversation?.participants.find(p => p.id !== profile?.id);

    const groupMessagesByDate = (msgs) => {
        const groups = {};
        msgs.forEach(msg => {
            const date = new Date(msg.timestamp);
            const dateString = date.toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
            
            const today = new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayString = yesterday.toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });

            let displayDate = dateString;
            if (dateString === today) displayDate = 'Today';
            if (dateString === yesterdayString) displayDate = 'Yesterday';

            if (!groups[displayDate]) {
                groups[displayDate] = [];
            }
            groups[displayDate].push(msg);
        });
        return groups;
    };

    const groupedMessages = groupMessagesByDate(messages);

    return (
        React.createElement('div', { className: 'flex-grow bg-[#efeae2] dark:bg-[#0b141a] flex flex-col min-h-0 relative' },
            React.createElement('div', { 
                className: "absolute inset-0 opacity-[0.06] pointer-events-none",
                style: {
                    backgroundImage: "radial-gradient(#4a5568 1px, transparent 1px)",
                    backgroundSize: "20px 20px"
                }
            }),

            React.createElement('div', { className: "flex items-center justify-between px-4 py-2 bg-[#f0f2f5] dark:bg-[#202c33] border-l border-slate-200 dark:border-slate-700/30 flex-shrink-0 h-16 z-10" },
                React.createElement('div', { className: "flex items-center gap-2" },
                    React.createElement('button', { onClick: onBack, className: 'md:hidden p-2 mr-1 rounded-full hover:bg-slate-200 dark:hover:bg-[#37404a] text-[#54656f] dark:text-[#aebac1]' },
                        React.createElement(ArrowLeftIcon, { className: 'w-6 h-6' })
                    ),
                    otherParticipant ? (
                        React.createElement('div', { className: "flex items-center gap-3 cursor-pointer" },
                            React.createElement('img', { src: otherParticipant.picture, alt: otherParticipant.name, className: 'w-10 h-10 rounded-full object-cover' }),
                            React.createElement('div', null,
                                React.createElement('h3', { className: 'font-normal text-base text-[#111b21] dark:text-[#e9edef] leading-tight' }, otherParticipant.name),
                                React.createElement('p', { className: 'text-xs text-[#667781] dark:text-[#8696a0]' }, 'click here for contact info')
                            )
                        )
                    ) : !isLoading && React.createElement('div', {className: 'h-10'})
                ),
                React.createElement('div', { className: "flex items-center gap-3 text-[#54656f] dark:text-[#aebac1]" },
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10" }, React.createElement(SearchIcon, { className: "w-5 h-5" })),
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10" }, React.createElement(MenuIcon, { className: "w-5 h-5" }))
                )
            ),

            React.createElement('div', { id: id, className: 'flex-grow p-4 overflow-y-auto z-10 flex flex-col custom-scrollbar' },
                isLoading ? (
                    React.createElement('div', { className: "flex-grow flex items-center justify-center" }, React.createElement(Spinner, null))
                ) : (
                    Object.keys(groupedMessages).map(dateLabel => (
                        React.createElement(React.Fragment, { key: dateLabel },
                            React.createElement('div', { className: "flex justify-center mb-4 sticky top-0 z-10" },
                                React.createElement('span', { className: "bg-white dark:bg-[#182229] text-[#54656f] dark:text-[#8696a0] text-xs px-3 py-1.5 rounded-lg shadow-sm uppercase tracking-wide border border-black/5 dark:border-white/5" }, dateLabel)
                            ),
                            groupedMessages[dateLabel].map(msg => {
                                const isMe = msg.senderId === profile.id;
                                return React.createElement('div', {
                                    key: msg.id,
                                    className: `flex mb-1 ${isMe ? 'justify-end' : 'justify-start'}`
                                },
                                    React.createElement('div', {
                                        className: `relative max-w-[85%] lg:max-w-[65%] px-2 py-1 rounded-lg shadow-sm text-sm ${
                                            isMe 
                                            ? 'bg-[#d9fdd3] dark:bg-[#005c4b] rounded-tr-none text-[#111b21] dark:text-[#e9edef]' 
                                            : 'bg-white dark:bg-[#202c33] rounded-tl-none text-[#111b21] dark:text-[#e9edef]'
                                        }`,
                                        style: { minWidth: '80px' }
                                    },
                                        isMe ? 
                                        React.createElement('span', { className: "absolute -right-2 top-0 text-[#d9fdd3] dark:text-[#005c4b]" }, 
                                            React.createElement('svg', { viewBox: "0 0 8 13", width: "8", height: "13", className: "fill-current" }, React.createElement('path', { d: "M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" }))
                                        ) :
                                        React.createElement('span', { className: "absolute -left-2 top-0 text-white dark:text-[#202c33]" },
                                            React.createElement('svg', { viewBox: "0 0 8 13", width: "8", height: "13", className: "fill-current transform scale-x-[-1]" }, React.createElement('path', { d: "M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" }))
                                        ),

                                        msg.attachment && (
                                            React.createElement('div', { className: "mb-1 mt-1" },
                                                msg.attachment.mimeType.startsWith('image/') ? (
                                                    React.createElement('a', { href: msg.attachment.path, target: "_blank", rel: "noopener noreferrer", className: "block" },
                                                        React.createElement('img', { src: msg.attachment.path, alt: msg.attachment.name, className: "rounded-md max-w-full h-auto cursor-pointer object-cover", style: { maxHeight: '300px' } })
                                                    )
                                                ) : msg.attachment.mimeType.startsWith('audio/') ? (
                                                    React.createElement('div', { className: "flex items-center gap-3 p-2 min-w-[200px]" },
                                                        React.createElement('button', {
                                                            onClick: (e) => {
                                                                const audio = e.currentTarget.parentElement.querySelector('audio');
                                                                handlePlayAudioMessage(msg.attachment.path, audio);
                                                            },
                                                            className: "p-2 rounded-full text-[#54656f] dark:text-[#aebac1]"
                                                        }, isPlayingAudio && currentPlayingAudioRef.current?.src.endsWith(msg.attachment.path) && !currentPlayingAudioRef.current?.paused ? React.createElement(PauseIcon, { className: "w-8 h-8" }) : React.createElement(PlayIcon, { className: "w-8 h-8" })),
                                                        React.createElement('div', { className: "flex flex-col" },
                                                            React.createElement('div', { className: "h-1 w-24 bg-slate-300 dark:bg-slate-600 rounded-full mt-2" }),
                                                            React.createElement('span', { className: "text-xs text-[#667781] dark:text-[#8696a0] mt-1" }, t('voice_message'))
                                                        ),
                                                        React.createElement('audio', { 
                                                            src: msg.attachment.path, 
                                                            preload: "metadata", 
                                                            className: "hidden"
                                                        })
                                                    )
                                                ) : (
                                                    React.createElement('a', { href: msg.attachment.path, download: msg.attachment.name, className: "flex items-center gap-3 bg-black/5 dark:bg-white/10 p-3 rounded-lg" },
                                                        React.createElement(FileIcon, { className: "w-8 h-8 text-[#54656f] dark:text-[#aebac1]" }),
                                                        React.createElement('span', { className: "text-sm font-medium truncate max-w-[150px]" }, msg.attachment.name)
                                                    )
                                                )
                                            )
                                        ),
                                        msg.text && React.createElement('p', { className: 'pt-1 px-1 whitespace-pre-wrap pb-1' }, msg.text),
                                        
                                        React.createElement('div', { className: "float-right flex items-center gap-1 mt-1 ml-2" },
                                            React.createElement('span', { className: "text-[11px] text-[#667781] dark:text-[#8696a0]" },
                                                new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase()
                                            ),
                                            isMe && React.createElement(StatusTicks, { message: msg, userId: profile.id })
                                        )
                                    )
                                );
                            })
                        )
                    ))
                ),
                React.createElement('div', { ref: messagesEndRef })
            ),
            
            (recordedAudioBlob || fileToSend) && (
                React.createElement('div', { className: "absolute bottom-20 left-4 right-4 z-20 bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg shadow-lg p-3 flex items-center justify-between border-l-4 border-[#00a884]" },
                    recordedAudioBlob ? (
                        React.createElement('div', { className: "flex items-center gap-3 w-full" },
                            React.createElement(MicrophoneFilledIcon, { className: "w-6 h-6 text-red-500 animate-pulse" }),
                            React.createElement('audio', { src: recordedAudioBlob, controls: true, className: "h-8 flex-grow" }),
                            React.createElement('button', { onClick: cancelRecording, className: "text-[#54656f] dark:text-[#aebac1]" }, React.createElement(CloseIcon, { className: "w-5 h-5" }))
                        )
                    ) : (
                        React.createElement('div', { className: "flex items-center gap-3 w-full" },
                            React.createElement(FileIcon, { className: "w-6 h-6 text-[#54656f] dark:text-[#aebac1]" }),
                            React.createElement('span', { className: "text-sm text-[#111b21] dark:text-[#e9edef] truncate" }, fileToSend.name),
                            React.createElement('button', { onClick: () => setFileToSend(null), className: "text-[#54656f] dark:text-[#aebac1] ml-auto" }, React.createElement(CloseIcon, { className: "w-5 h-5" }))
                        )
                    )
                )
            ),

            isAttachMenuOpen && React.createElement(AttachmentMenu, { onSelect: handleAttachmentSelect }),

            React.createElement('div', { className: "min-h-[62px] bg-[#f0f2f5] dark:bg-[#202c33] px-2 py-2 flex items-end gap-2 z-20" },
                !isRecording ? (
                    React.createElement(React.Fragment, null,
                        React.createElement('button', { className: "p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1] mb-1.5" },
                            React.createElement(SmileyIcon, { className: "w-7 h-7" })
                        ),
                        React.createElement('div', { className: "relative" },
                            React.createElement('input', {
                                type: "file",
                                ref: fileInputRef,
                                className: "hidden",
                                onChange: handleFileSelect
                            }),
                            React.createElement('button', {
                                onClick: () => setIsAttachMenuOpen(!isAttachMenuOpen),
                                className: `p-2 rounded-full transition-colors mb-1.5 ${isAttachMenuOpen ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/10'} text-[#54656f] dark:text-[#aebac1]`,
                                title: "Attach"
                            },
                                React.createElement(PlusIcon, { className: `w-7 h-7 transition-transform duration-200 ${isAttachMenuOpen ? 'rotate-45' : ''}` })
                            )
                        ),
                        
                        React.createElement('div', { className: "flex-grow my-1 bg-white dark:bg-[#2a3942] rounded-lg flex items-center min-h-[42px] border border-transparent focus-within:border-white/0" },
                            React.createElement('textarea', {
                                ref: textareaRef,
                                value: newMessage,
                                onChange: e => setNewMessage(e.target.value),
                                onKeyDown: handleKeyDown,
                                placeholder: t('type_a_message'),
                                className: "w-full bg-transparent border-none focus:ring-0 px-4 py-2.5 max-h-[100px] resize-none text-[#111b21] dark:text-[#d1d7db] placeholder-[#8696a0] text-sm leading-5",
                                rows: 1,
                                disabled: isSending
                            })
                        )
                    )
                ) : (
                     React.createElement('div', { className: "flex-grow flex items-center gap-3 px-4 py-3" },
                        React.createElement('span', { className: "text-red-500 text-sm font-mono animate-pulse" }, "Recording..."),
                        React.createElement('span', { className: "text-[#111b21] dark:text-[#e9edef] text-sm font-mono" }, formatRecordingTime(recordingTime)),
                        React.createElement('button', { onClick: cancelRecording, className: "ml-auto text-[#ef4444] font-medium text-sm" }, "Cancel")
                     )
                ),

                (newMessage.trim() || fileToSend || recordedAudioBlob) ? (
                    React.createElement('button', {
                        onClick: handleSend,
                        disabled: isSending,
                        className: "p-3 mb-1.5 bg-[#00a884] text-white rounded-full hover:bg-[#008f6f] shadow-sm transition-transform transform active:scale-95 flex items-center justify-center"
                    },
                        isSending ? React.createElement(Spinner, { className: "w-5 h-5" }) : React.createElement(SendIcon, { className: "w-5 h-5" })
                    )
                ) : (
                     React.createElement('button', {
                        onClick: isRecording ? handleSend : startRecording,
                        className: `p-3 mb-1.5 rounded-full shadow-sm transition-all transform active:scale-95 flex items-center justify-center ${isRecording ? 'bg-[#00a884] text-white' : 'bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10'}`
                    },
                        isRecording ? React.createElement(SendIcon, { className: "w-5 h-5" }) : React.createElement(MicrophoneIcon, { className: "w-6 h-6" })
                    )
                )
            )
        )
    );
};

export default ChatWindow;