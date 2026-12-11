import React, { useRef, useEffect, useCallback } from 'react';
import { useLocalization } from '../contexts/LocalizationContext.js';
import { CancelIcon } from './icons.js';

const SignaturePadModal = ({ onClose, onSave }) => {
    const { t } = useLocalization();
    const canvasRef = useRef(null);
    const isDrawing = useRef(false);
    const lastPos = useRef({ x: 0, y: 0 });

    const getCanvasContext = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        return canvas.getContext('2d');
    }, []);

    const getPointerPosition = useCallback((e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches ? e.touches[0] : e;
        return {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };
    }, []);

    const startDrawing = useCallback((e) => {
        e.preventDefault();
        isDrawing.current = true;
        lastPos.current = getPointerPosition(e);
    }, [getPointerPosition]);

    const draw = useCallback((e) => {
        e.preventDefault();
        if (!isDrawing.current) return;
        
        const ctx = getCanvasContext();
        if (!ctx) return;

        const pos = getPointerPosition(e);
        ctx.beginPath();
        ctx.moveTo(lastPos.current.x, lastPos.current.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        lastPos.current = pos;
    }, [getCanvasContext, getPointerPosition]);

    const stopDrawing = useCallback((e) => {
        e.preventDefault();
        isDrawing.current = false;
    }, []);

    const clearCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const ctx = getCanvasContext();
        if (canvas && ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }, [getCanvasContext]);

    const handleSave = useCallback(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            onSave(canvas.toDataURL('image/png'));
        }
    }, [onSave]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = getCanvasContext();
        if (canvas && ctx) {
            // Set canvas size based on display size to avoid blurriness
            const { width, height } = canvas.getBoundingClientRect();
            canvas.width = width;
            canvas.height = height;

            ctx.strokeStyle = '#333';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            
            // Mouse events
            canvas.addEventListener('mousedown', startDrawing);
            canvas.addEventListener('mousemove', draw);
            canvas.addEventListener('mouseup', stopDrawing);
            canvas.addEventListener('mouseleave', stopDrawing);
            
            // Touch events
            canvas.addEventListener('touchstart', startDrawing);
            canvas.addEventListener('touchmove', draw);
            canvas.addEventListener('touchend', stopDrawing);
        }
        
        return () => {
            if (canvas) {
                canvas.removeEventListener('mousedown', startDrawing);
                canvas.removeEventListener('mousemove', draw);
                canvas.removeEventListener('mouseup', stopDrawing);
                canvas.removeEventListener('mouseleave', stopDrawing);
                canvas.removeEventListener('touchstart', startDrawing);
                canvas.removeEventListener('touchmove', draw);
                canvas.removeEventListener('touchend', stopDrawing);
            }
        };
    }, [getCanvasContext, startDrawing, draw, stopDrawing]);

    return (
        React.createElement(React.Fragment, null,
            React.createElement('div', { className: "fixed inset-0 bg-black bg-opacity-75 z-40 animate-fade-in", onClick: onClose }),
            React.createElement('div', {
                className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in",
                role: "dialog",
                'aria-modal': "true",
            },
                React.createElement('div', { className: "relative bg-slate-100 dark:bg-gray-800 text-slate-800 dark:text-gray-100 rounded-lg shadow-xl flex flex-col w-full max-w-lg", onClick: (e) => e.stopPropagation() },
                    React.createElement('div', { className: "flex items-start justify-between p-4 border-b border-slate-200 dark:border-gray-700" },
                        React.createElement('h5', { className: "text-lg font-bold" }, t('draw_signature')),
                        React.createElement('button', { type: "button", className: "text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white", 'aria-label': t('close'), onClick: onClose },
                            React.createElement(CancelIcon, { className: "w-6 h-6" })
                        )
                    ),
                    React.createElement('div', { className: "p-4" },
                        React.createElement('canvas', { ref: canvasRef, className: "w-full h-48 bg-white rounded-md cursor-crosshair" })
                    ),
                    React.createElement('div', { className: "flex items-center justify-between p-4 border-t border-slate-200 dark:border-gray-700" },
                        React.createElement('button', {
                            onClick: clearCanvas,
                            className: "px-4 py-2 border border-slate-300 dark:border-gray-500 text-sm font-medium rounded-md shadow-sm text-slate-700 dark:text-gray-200 hover:bg-slate-200 dark:hover:bg-gray-700"
                        }, t('clear')),
                        React.createElement('button', {
                            onClick: handleSave,
                            className: "px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                        }, t('save_signature'))
                    )
                )
            )
        )
    );
};

export default SignaturePadModal;