import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext.js';

const WebSocketContext = createContext(undefined);

const messageChannel = new BroadcastChannel('message-channel');
const notificationChannel = new BroadcastChannel('notification-channel');

export const WebSocketProvider = ({ children }) => {
    const { profile } = useAuth();
    const wsRef = useRef(null);
    const [isConnected, setIsConnected] = useState(false);
    
    useEffect(() => {
        if (!profile) return;

        let ws;
        let reconnectTimeout;

        const connect = () => {
            const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
            const wsUrl = `${protocol}://${window.location.host}?userId=${profile.id}`;
            
            ws = new WebSocket(wsUrl);
            wsRef.current = ws;

            ws.onopen = () => {
                console.log('WebSocket connected');
                setIsConnected(true);
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'NEW_MESSAGE') {
                        messageChannel.postMessage({
                            type: 'NEW_MESSAGE',
                            payload: data.payload,
                        });
                    } else if (data.type === 'NEW_NOTIFICATION') {
                        notificationChannel.postMessage({
                            type: 'refetch-notifications'
                        });
                    }
                } catch (e) {
                    console.error('Error parsing WebSocket message:', e);
                }
            };

            ws.onerror = (error) => {
                console.error('WebSocket error:', error);
            };

            ws.onclose = () => {
                console.log('WebSocket disconnected');
                setIsConnected(false);
                // Attempt to reconnect after 3 seconds
                reconnectTimeout = setTimeout(connect, 3000);
            };
        };

        connect();

        return () => {
            if (ws) {
                ws.onclose = null; // Prevent reconnect loop on unmount
                ws.close();
            }
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
            }
            wsRef.current = null;
        };
    }, [profile]);

    const sendMessage = useCallback((message) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(message));
        } else {
            console.error('WebSocket is not connected.');
        }
    }, []);

    const value = {
        sendMessage,
        isConnected,
        isAvailable: true,
    };

    return (
        React.createElement(WebSocketContext.Provider, { value }, children)
    );
};

export const useWebSocket = () => {
    const context = useContext(WebSocketContext);
    if (context === undefined) {
        throw new Error('useWebSocket must be used within a WebSocketProvider');
    }
    return context;
};