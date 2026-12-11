
import React, { useState, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import ConversationList from './ConversationList.js';
import ChatWindow from './ChatWindow.js';
import NewChatView from './NewChatView.js';
import { SmartUoitcIcon } from './icons.js';

const MessagingInterface = ({ selectedConversationId, setSelectedConversationId, initialTask, onTaskConsumed }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [conversations, setConversations] = useState([]);
    const [view, setView] = useState('list'); // 'list', 'chat', 'new'
    const [isLoading, setIsLoading] = useState(true);
    const [isAutomationActive, setIsAutomationActive] = useState(false);

    const fetchConversations = useCallback(async () => {
        if (!profile) return;
        setIsLoading(true);
        try {
            const response = await fetch(`/api/conversations?userId=${profile.id}`);
            if (!response.ok) throw new Error('Failed to fetch conversations');
            const data = await response.json();
            setConversations(data);
            return data;
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }, [profile]);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    // --- Handle AI Automation ---
    useEffect(() => {
        const runAutomation = async () => {
            if (initialTask && profile && !isAutomationActive) {
                setIsAutomationActive(true);
                // initialTask format: "Recipient Name: Message content"
                const [targetName, ...messageParts] = initialTask.split(':');
                const messageContent = messageParts.join(':').trim();
                
                if (targetName && messageContent) {
                    try {
                        const usersRes = await fetch('/api/users');
                        const users = await usersRes.json();
                        const targetUser = users.find(u => u.name.toLowerCase().includes(targetName.trim().toLowerCase()) && u.id !== profile.id);
                        
                        if (targetUser) {
                            const convRes = await fetch('/api/conversations', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ creatorId: profile.id, participantId: targetUser.id }),
                            });
                            if (convRes.ok) {
                                const conversation = await convRes.json();
                                handleNewChatStarted(conversation);
                                // Note: Pre-filling the actual chat input is harder without DOM refs or shared state, 
                                // but setting the conversation opens the window.
                            }
                        }
                    } catch (e) { console.error("Messaging automation failed", e); }
                }
                onTaskConsumed();
                setIsAutomationActive(false);
            }
        };
        runAutomation();
    }, [initialTask, profile, onTaskConsumed]);

    const handleLocalMessageUpdate = (newMessage) => {
        setConversations(prevConvos => {
            const conversationId = newMessage.conversationId;
            const convoIndex = prevConvos.findIndex(c => c.id === conversationId);
            if (convoIndex > -1) {
                const updatedConvo = { ...prevConvos[convoIndex], lastMessage: newMessage };
                const remainingConvos = prevConvos.filter(c => c.id !== conversationId);
                return [updatedConvo, ...remainingConvos];
            }
            return prevConvos;
        });
    };
    
    useEffect(() => {
        if (selectedConversationId) setView('chat');
        else setView('list');
    }, [selectedConversationId]);

    useEffect(() => {
        if (!profile) return;
        const channel = new BroadcastChannel('message-channel');
        const handleMessage = (event) => {
            if (event.data.type === 'NEW_MESSAGE') {
                const { conversationId, message } = event.data.payload;
                setConversations(prevConvos => {
                    const convoIndex = prevConvos.findIndex(c => c.id === conversationId);
                    if (convoIndex !== -1) {
                        const updatedConvo = { ...prevConvos[convoIndex], lastMessage: message };
                        if (message.senderId !== profile.id && conversationId !== selectedConversationId) {
                            updatedConvo.unreadCount = (updatedConvo.unreadCount || 0) + 1;
                        }
                        const remainingConvos = prevConvos.filter(c => c.id !== conversationId);
                        return [updatedConvo, ...remainingConvos];
                    } else { fetchConversations(); return prevConvos; }
                });
            }
        };
        channel.addEventListener('message', handleMessage);
        return () => { channel.removeEventListener('message', handleMessage); channel.close(); };
    }, [fetchConversations, profile, selectedConversationId]);

    const handleSelectConversation = (conversationId) => {
        setSelectedConversationId(conversationId);
        setView('chat');
        const url = new URL(window.location);
        url.searchParams.set('conversationId', conversationId);
        window.history.pushState({ conversationId }, '', url);
    };

    const handleStartNewChat = () => { setSelectedConversationId(null); setView('new'); };
    
    const handleNewChatStarted = (conversation) => {
        fetchConversations().then(() => {
            setSelectedConversationId(conversation.id);
            setView('chat');
            const url = new URL(window.location);
            url.searchParams.set('conversationId', conversation.id);
            window.history.pushState({ conversationId: conversation.id }, '', url);
        });
    };

    const handleBackToList = () => {
        setSelectedConversationId(null);
        setView('list');
        fetchConversations();
        const url = new URL(window.location);
        url.searchParams.delete('conversationId');
        window.history.pushState({}, '', url);
    }

    const renderRightPanel = () => {
        if (view === 'new') return React.createElement(NewChatView, { onChatStarted: handleNewChatStarted, onBack: handleBackToList });
        if (view === 'chat' && selectedConversationId) {
            const conversation = conversations.find(c => c.id === selectedConversationId);
            return React.createElement(ChatWindow, {
                id: "chat-window-scroll",
                conversationId: selectedConversationId,
                otherParticipant: conversation?.otherParticipant,
                onBack: handleBackToList,
                onNewMessage: handleLocalMessageUpdate
            });
        }
        return (
            React.createElement('div', { className: 'hidden md:flex flex-col items-center justify-center h-full bg-[#f0f2f5] dark:bg-[#222e35] text-[#41525d] dark:text-[#8696a0] border-b-[6px] border-[#25d366]' },
                React.createElement(SmartUoitcIcon, { className: "w-32 h-32 opacity-20 mb-6" }),
                React.createElement('h1', { className: "text-2xl font-light text-[#41525d] dark:text-[#e9edef] mb-4" }, "Smart UOITC Messaging"),
                React.createElement('p', { className: "text-sm text-center max-w-md" }, t('select_a_conversation'))
            )
        );
    }
    
    const showChat = (view === 'chat' && selectedConversationId) || view === 'new';

    return (
        React.createElement('div', { className: "flex-grow flex flex-row overflow-hidden bg-white dark:bg-[#111b21]" },
            React.createElement('div', { className: `w-full md:w-[35%] lg:w-[30%] xl:w-[25%] flex-col border-r border-slate-200 dark:border-[#202c33] z-10 ${showChat ? 'hidden md:flex' : 'flex'}` },
                 React.createElement(ConversationList, {
                    id: "conversation-list-scroll", conversations: conversations, onSelectConversation: handleSelectConversation, selectedConversationId: selectedConversationId, onNewChat: handleStartNewChat, isLoading: isLoading
                })
            ),
            React.createElement('div', { className: `w-full md:w-[65%] lg:w-[70%] xl:w-[75%] flex flex-col ${showChat ? 'flex' : 'hidden md:flex'}` },
                renderRightPanel()
            )
        )
    );
};

export default MessagingInterface;
