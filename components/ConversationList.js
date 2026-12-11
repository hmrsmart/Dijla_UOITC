import React, { useState } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { useAuth } from '../contexts/AuthContext.js';
import Spinner from './Spinner.js';
import { PlusIcon, SearchIcon, FilterIcon, CommunityIcon, StatusIcon, ChannelIcon, MenuIcon } from './icons.js';

const ConversationList = ({ id, conversations, onSelectConversation, selectedConversationId, onNewChat, isLoading }) => {
    const { t } = useLocalization();
    const { profile } = useAuth();
    const [searchQuery, setSearchQuery] = useState('');

    const formatTimestamp = (timestamp) => {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        const now = new Date();
        const diffSeconds = Math.floor((now - date) / 1000);
        const diffDays = Math.floor(diffSeconds / 86400);

        if (diffDays === 0) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        }
        if (diffDays === 1) {
            return 'Yesterday';
        }
        if (diffDays < 7) {
            return date.toLocaleDateString([], { weekday: 'long' });
        }
        return date.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' });
    };
    
    const LastMessagePreview = ({ message }) => {
        if (!message) return null;

        if (message.attachment) {
            const fileName = message.attachment.name || 'Photo';
            const isAudio = message.attachment.mimeType?.startsWith('audio/');
            return (
                React.createElement('span', { className: 'flex items-center gap-1 text-slate-500 dark:text-slate-400' },
                    React.createElement('span', null, isAudio ? '🎤' : '📷'),
                    React.createElement('span', { className: 'truncate' }, isAudio ? 'Voice Message' : fileName)
                )
            );
        }
        
        return React.createElement('span', { className: 'truncate text-slate-500 dark:text-slate-400' }, message.text);
    };

    if (isLoading) {
        return (
            React.createElement('div', { className: "flex-grow flex items-center justify-center bg-white dark:bg-[#111b21]" }, React.createElement(Spinner, null))
        );
    }

    const filteredConversations = conversations.filter(conv => 
        conv.otherParticipant.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        React.createElement('div', { className: 'h-full bg-white dark:bg-[#111b21] flex flex-col border-r border-slate-200 dark:border-[#202c33]' },
            // WhatsApp Header
            React.createElement('div', { className: "flex items-center justify-between px-4 py-2 bg-[#f0f2f5] dark:bg-[#202c33] flex-shrink-0 h-16" },
                // Profile Picture
                React.createElement('div', { className: "flex items-center" },
                    profile?.picture ? 
                    React.createElement('img', { src: profile.picture, className: "w-10 h-10 rounded-full cursor-pointer", alt: "Profile" }) :
                    React.createElement('div', { className: "w-10 h-10 rounded-full bg-slate-300 dark:bg-slate-600" })
                ),
                // Icons
                React.createElement('div', { className: "flex items-center gap-3 text-[#54656f] dark:text-[#aebac1]" },
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10", title: "Communities" }, React.createElement(CommunityIcon, { className: "w-6 h-6" })),
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10", title: "Status" }, React.createElement(StatusIcon, { className: "w-6 h-6" })),
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10", title: "Channels" }, React.createElement(ChannelIcon, { className: "w-6 h-6" })),
                    React.createElement('button', { onClick: onNewChat, className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10", title: t('new_chat') }, React.createElement(PlusIcon, { className: "w-6 h-6" })),
                    React.createElement('button', { className: "p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10", title: "Menu" }, React.createElement(MenuIcon, { className: "w-6 h-6" }))
                )
            ),
            
            // Search Bar
            React.createElement('div', { className: "px-3 py-2 bg-white dark:bg-[#111b21] border-b border-slate-100 dark:border-[#202c33]" },
                React.createElement('div', { className: "relative flex items-center bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg px-3 h-9" },
                    React.createElement('div', { className: "text-[#54656f] dark:text-[#aebac1] mr-4 cursor-pointer" },
                        searchQuery ? 
                        React.createElement('button', { onClick: () => setSearchQuery('') }, React.createElement(PlusIcon, { className: "w-5 h-5 rotate-45" })) : 
                        React.createElement(SearchIcon, { className: "w-5 h-5" })
                    ),
                    React.createElement('input', { 
                        type: "text", 
                        placeholder: "Search or start new chat", 
                        className: "bg-transparent border-none focus:ring-0 w-full text-sm text-[#3b4a54] dark:text-[#d1d7db] placeholder-[#54656f] dark:placeholder-[#8696a0]",
                        value: searchQuery,
                        onChange: (e) => setSearchQuery(e.target.value)
                    }),
                    React.createElement('button', { className: "ml-2 text-[#54656f] dark:text-[#aebac1]" },
                        React.createElement(FilterIcon, { className: "w-5 h-5" })
                    )
                )
            ),

            // List
            React.createElement('div', { id: id, className: 'flex-grow overflow-y-auto custom-scrollbar' },
                filteredConversations.length > 0 ? (
                    filteredConversations.map(conv => (
                        React.createElement('div', { key: conv.id },
                            React.createElement('button', {
                                onClick: () => onSelectConversation(conv.id),
                                className: `w-full text-left flex items-center px-3 py-3 gap-3 transition-colors group relative ${selectedConversationId === conv.id ? 'bg-[#f0f2f5] dark:bg-[#2a3942]' : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'}`
                            },
                                React.createElement('img', {
                                    src: conv.otherParticipant.picture,
                                    alt: conv.otherParticipant.name,
                                    className: 'w-12 h-12 rounded-full object-cover flex-shrink-0'
                                }),
                                React.createElement('div', { className: 'flex-grow overflow-hidden border-b border-slate-100 dark:border-[#2a3942] pb-3 h-full flex flex-col justify-center group-hover:border-transparent' },
                                    React.createElement('div', { className: 'flex justify-between items-center mb-1' },
                                        React.createElement('h3', { className: `font-normal text-base truncate ${conv.unreadCount > 0 ? 'text-black dark:text-white font-semibold' : 'text-[#111b21] dark:text-[#e9edef]'}` }, conv.otherParticipant.name),
                                        React.createElement('span', { className: `text-xs flex-shrink-0 ${conv.unreadCount > 0 ? 'text-[#00a884] font-semibold' : 'text-[#667781] dark:text-[#8696a0]'}` }, formatTimestamp(conv.lastMessage?.timestamp))
                                    ),
                                    React.createElement('div', { className: 'flex justify-between items-center' },
                                        React.createElement('div', { className: "flex-grow min-w-0 pr-2 text-sm" },
                                            React.createElement(LastMessagePreview, { message: conv.lastMessage })
                                        ),
                                        conv.unreadCount > 0 &&
                                            React.createElement('span', { className: 'bg-[#00a884] text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center flex-shrink-0' }, conv.unreadCount)
                                    )
                                ),
                                // Chevron for menu (visual only for now)
                                React.createElement('div', { className: "absolute right-3 top-8 hidden group-hover:block" },
                                    React.createElement('svg', { viewBox: "0 0 19 20", width: "19", height: "20", className: "fill-[#8696a0]" },
                                        React.createElement('path', { fill: "currentColor", d: "M3.8 6.7l5.7 5.7 5.7-5.7 1.6 1.6-7.3 7.2-7.3-7.2 1.6-1.6z" })
                                    )
                                )
                            )
                        )
                    ))
                ) : (
                    React.createElement('div', { className: "text-center p-6 text-[#667781] dark:text-[#8696a0]" },
                        React.createElement('p', null, t('no_conversations')),
                        React.createElement('p', { className: 'text-sm mt-2'}, t('start_one_by_clicking'))
                    )
                )
            )
        )
    );
};

export default ConversationList;