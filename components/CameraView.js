import React, { useRef, useEffect, useCallback, useState } from 'react';
import { CameraIcon, ErrorIcon } from './icons.js';
import { useLocalization } from '../contexts/LocalizationContext.js';

const CameraView = ({ onCapture, onError }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const { t } = useLocalization();

  const [hasPermission, setHasPermission] = useState(null);
  const [showCaptureButton, setShowCaptureButton] = useState(false);

  const startCamera = useCallback(async () => {
    setHasPermission(null);
    setShowCaptureButton(false);

    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
    }

    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch (err) {
      console.warn("Could not get 'environment' camera, trying default.", err);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        onError(t('camera_denied'));
        setHasPermission(false);
        return;
      }
      
      try {
        streamRef.current = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (fallbackErr) {
        console.error("Error accessing camera:", fallbackErr);
        let message = t('camera_in_use');
        if (fallbackErr instanceof DOMException) {
          switch (fallbackErr.name) {
            case 'NotFoundError':
            case 'DevicesNotFoundError':
              message = t('camera_not_found');
              break;
            case 'NotAllowedError':
            case 'PermissionDeniedError':
              message = t('camera_denied');
              break;
            case 'NotReadableError':
            case 'TrackStartError':
              message = t('camera_hardware_error');
              break;
          }
        }
        onError(message);
        setHasPermission(false);
        return;
      }
    }
    
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      setHasPermission(true);
      // Delay button show to avoid jarring layout shift
      setTimeout(() => setShowCaptureButton(true), 300);
    } else {
      onError(t('camera_init_failed'));
      setHasPermission(false);
    }
  }, [onError, t]);

  // Start camera on component mount
  useEffect(() => {
    startCamera();

    // Cleanup stream on component unmount
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [startCamera]);

  const handleCaptureClick = useCallback(() => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        onCapture(dataUrl);
      } else {
        onError(t('error_canvas_context'));
      }
    }
  }, [onCapture, onError, t]);


  return (
    React.createElement('div', { className: "relative w-full h-full flex flex-col items-center justify-center bg-white dark:bg-black text-gray-900 dark:text-gray-100" },
      React.createElement('div', { className: "w-full h-full bg-black" },
        hasPermission === false && (
          React.createElement('div', { className: "w-full h-full flex flex-col items-center justify-center text-center text-gray-400 p-4" },
              React.createElement(ErrorIcon, { className: "text-red-500 mb-4 w-12 h-12" }),
              React.createElement('p', { className: "font-semibold text-lg" }, t('camera_access_issue')),
              React.createElement('p', { className: "text-sm mb-4" }, t('camera_allow_prompt'))
          )
        ),
        hasPermission === null && (
           React.createElement('div', { className: "w-full h-full flex items-center justify-center text-center text-gray-400" }, t('camera_requesting_access'))
        ),
        React.createElement('video', {
          ref: videoRef,
          autoPlay: true,
          playsInline: true,
          className: `w-full h-full object-contain transition-opacity duration-300 ${hasPermission ? 'opacity-100' : 'opacity-0'}`
        }),
        showCaptureButton && hasPermission && (
            React.createElement('div', { className: "absolute bottom-0 left-0 right-0 p-4 flex justify-center bg-gradient-to-t from-black/60 to-transparent animate-fade-in" },
              React.createElement('button', {
                onClick: handleCaptureClick,
                className: "bg-white rounded-full border-4 border-white flex items-center justify-center text-gray-800 transition-transform active:scale-95",
                style: { width: '5rem', height: '5rem' },
                'aria-label': t('capture_document')
              },
                React.createElement(CameraIcon, { className: "w-10 h-10" })
              )
            )
        )
      )
    )
  );
};

export default CameraView;