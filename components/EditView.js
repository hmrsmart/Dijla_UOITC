import React, { useState, useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import { findDocumentContours, perspectiveTransformAndCrop, findDocumentLines } from '../utils/imageProcessing.js';
import Spinner from './Spinner.js';
import { useLocalization } from '../contexts/LocalizationContext.js';

const EditView = forwardRef(({ imageDataUrl, onComplete, onError, enhancements, onEnhancementChange, isAutoEnhancing, onSelectionChange, onHistoryChange }, ref) => {
  const { t } = useLocalization();
  const canvasRef = useRef(null);
  const magnifierCanvasRef = useRef(null);
  const imageRef = useRef(null);
  const originalMatRef = useRef(null);
  const edgedMatRef = useRef(null);
  const linesRef = useRef(null);
  const snapIndicatorRef = useRef(null);
  const snapLineIndicatorRef = useRef(null);

  const [status, setStatus] = useState('loading');
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [draggedCorners, setDraggedCorners] = useState(null);
  const [magnifier, setMagnifier] = useState({ visible: false, pos: { x: 0, y: 0 }, imagePos: { x: 0, y: 0 } });
  
  const [canvasLayout, setCanvasLayout] = useState({ scale: 1, offsetX: 0, offsetY: 0, width: 0, height: 0 });
  
  const [viewTransform, setViewTransform] = useState({ scale: 1, offset: { x: 0, y: 0 } });
  const panState = useRef({ isPanning: false, lastPos: { x: 0, y: 0 } });
  const pinchState = useRef({ isPinching: false, initialDist: 0 });
  const dragState = useRef({ isDragging: false, type: 'all', boxIndex: -1, target: null, offset: { x: 0, y: 0 } });

  const enhancementHistoryTimeoutRef = useRef(null);
  const currentState = history[historyIndex];
  
  const { brightness, contrast, isGrayscale, saturation } = enhancements;
  
  const { allCorners, selectedBoxIndex } = currentState || { allCorners: [], selectedBoxIndex: null };
  const cornersToDraw = draggedCorners ?? allCorners;

  const updateHistory = useCallback((newState) => {
    const currentState = history[historyIndex];
    const nextState = { ...currentState, ...newState };
    
    if (JSON.stringify(currentState) === JSON.stringify(nextState)) return;

    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(nextState);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex]);

  useEffect(() => {
    if (enhancementHistoryTimeoutRef.current) {
        clearTimeout(enhancementHistoryTimeoutRef.current);
    }
    const currentHistoryEnhancements = history[historyIndex]?.enhancements;
    if (currentHistoryEnhancements && JSON.stringify(currentHistoryEnhancements) !== JSON.stringify(enhancements)) {
        enhancementHistoryTimeoutRef.current = window.setTimeout(() => {
            updateHistory({ enhancements });
        }, 500);
    }
    return () => {
        if (enhancementHistoryTimeoutRef.current) {
            clearTimeout(enhancementHistoryTimeoutRef.current);
        }
    };
  }, [enhancements, history, historyIndex, updateHistory]);
  
  useEffect(() => {
    onSelectionChange(selectedBoxIndex !== null);
  }, [selectedBoxIndex, onSelectionChange]);

  useEffect(() => {
    onHistoryChange({
      canUndo: historyIndex > 0,
      canRedo: historyIndex < history.length - 1,
    });
  }, [historyIndex, history.length, onHistoryChange]);

  const handleReset = useCallback(() => {
    if (history.length > 0 && history[0]) {
        const firstState = history[0];
        if (JSON.stringify(firstState) !== JSON.stringify(currentState)) {
          updateHistory(firstState);
          onEnhancementChange(firstState.enhancements);
        }
    }
    setViewTransform({ scale: 1, offset: { x: 0, y: 0 } });
  }, [history, currentState, updateHistory, onEnhancementChange]);

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      onEnhancementChange(history[newIndex].enhancements);
    }
  }, [historyIndex, history, onEnhancementChange]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      onEnhancementChange(history[newIndex].enhancements);
    }
  }, [historyIndex, history.length, onEnhancementChange]);

  useImperativeHandle(ref, () => ({
    process: handleProcessImage,
    reset: handleReset,
    addBox: () => {
        if (!imageRef.current) return;
        const { naturalWidth: w, naturalHeight: h } = imageRef.current;
        
        let newBox;

        if (allCorners.length > 0) {
            const previousBox = allCorners[allCorners.length - 1];
            const offsetX = w * 0.05;
            const offsetY = h * 0.05;

            const potentialNewBox = previousBox.map(p => ({
                x: p.x + offsetX,
                y: p.y + offsetY,
            }));
            
            const boxMinX = Math.min(...potentialNewBox.map(p => p.x));
            const boxMaxX = Math.max(...potentialNewBox.map(p => p.x));
            const boxMinY = Math.min(...potentialNewBox.map(p => p.y));
            const boxMaxY = Math.max(...potentialNewBox.map(p => p.y));
            
            let shiftX = 0;
            let shiftY = 0;

            if (boxMaxX > w) {
                shiftX = w - boxMaxX;
            } else if (boxMinX < 0) {
                shiftX = -boxMinX;
            }

            if (boxMaxY > h) {
                shiftY = h - boxMaxY;
            } else if (boxMinY < 0) {
                shiftY = -boxMinY;
            }
            
            newBox = potentialNewBox.map(p => ({
                x: Math.max(0, Math.min(w, p.x + shiftX)),
                y: Math.max(0, Math.min(h, p.y + shiftY)),
            }));

        } else {
            newBox = [
                { x: w * 0.25, y: h * 0.25 }, { x: w * 0.75, y: h * 0.25 },
                { x: w * 0.75, y: h * 0.75 }, { x: w * 0.25, y: h * 0.75 },
            ];
        }

        updateHistory({
            allCorners: [...allCorners, newBox],
            selectedBoxIndex: allCorners.length
        });
    },
    deleteSelectedBox: () => {
        if (selectedBoxIndex === null) return;
        updateHistory({
            allCorners: allCorners.filter((_, i) => i !== selectedBoxIndex),
            selectedBoxIndex: null
        });
    },
    undo: handleUndo,
    redo: handleRedo,
  }));

  const isPointInPolygon = (point, polygon) => {
    let isInside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        const intersect = ((yi > point.y) !== (yj > point.y)) && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
        if (intersect) isInside = !isInside;
    }
    return isInside;
  };

  const applyEnhancements = useCallback((mat) => {
      let enhancedMat = mat.clone();

      if (isGrayscale) {
          cv.cvtColor(enhancedMat, enhancedMat, cv.COLOR_RGBA2GRAY);
          cv.cvtColor(enhancedMat, enhancedMat, cv.COLOR_GRAY2RGBA);
      } else if (saturation !== 1) {
          let hsv, channels;
          try {
              hsv = new cv.Mat();
              channels = new cv.MatVector();
              cv.cvtColor(enhancedMat, hsv, cv.COLOR_RGBA2RGB);
              cv.cvtColor(hsv, hsv, cv.COLOR_RGB2HSV);
              cv.split(hsv, channels);
              let s = channels.get(1);
              cv.convertScaleAbs(s, s, saturation, 0);
              cv.merge(channels, hsv);
              cv.cvtColor(hsv, enhancedMat, cv.COLOR_HSV2RGB);
              cv.cvtColor(enhancedMat, enhancedMat, cv.COLOR_RGB2RGBA);
          } finally {
              if (hsv) hsv.delete();
              if (channels) channels.delete();
          }
      }
      enhancedMat.convertTo(enhancedMat, -1, contrast, brightness);
      return enhancedMat;
  }, [isGrayscale, saturation, contrast, brightness]);

  const draw = useCallback(() => {
    if (!canvasRef.current || !imageRef.current) return;
    
    const baseMat = originalMatRef.current;
    if (!baseMat || baseMat.isDeleted()) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
    }

    let tempCanvas;
    try {
        let displayMat = applyEnhancements(baseMat);
        tempCanvas = document.createElement('canvas');
        cv.imshow(tempCanvas, displayMat);
        displayMat.delete();
    } catch(err) {
        console.error("Error during image enhancement/drawing:", err);
        const message = err instanceof Error ? err.message : String(err);
        if (!message.includes("Cannot pass deleted object")) {
            onError(t('error_an_error_occurred'));
        }
        return;
    }
    
    const baseScale = Math.min(rect.width / imageRef.current.naturalWidth, rect.height / imageRef.current.naturalHeight);
    const imgWidth = imageRef.current.naturalWidth * baseScale;
    const imgHeight = imageRef.current.naturalHeight * baseScale;
    const baseOffsetX = (rect.width - imgWidth) / 2;
    const baseOffsetY = (rect.height - imgHeight) / 2;
    
    if (canvasLayout.scale !== baseScale || canvasLayout.offsetX !== baseOffsetX || canvasLayout.offsetY !== baseOffsetY) {
      setCanvasLayout({ scale: baseScale, offsetX: baseOffsetX, offsetY: baseOffsetY, width: imgWidth, height: imgHeight });
    }

    ctx.clearRect(0, 0, rect.width, rect.height);
    
    const finalScale = baseScale * viewTransform.scale;
    const finalOffsetX = baseOffsetX * viewTransform.scale + viewTransform.offset.x;
    const finalOffsetY = baseOffsetY * viewTransform.scale + viewTransform.offset.y;

    ctx.save();
    ctx.translate(finalOffsetX, finalOffsetY);
    ctx.scale(finalScale, finalScale);
    
    ctx.drawImage(tempCanvas, 0, 0, imageRef.current.naturalWidth, imageRef.current.naturalHeight);

    cornersToDraw.forEach((corners, index) => {
        const isSelected = index === selectedBoxIndex;
        
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        corners.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
        ctx.closePath();
        
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = isSelected ? 'rgba(59, 130, 246, 0.3)' : 'rgba(0, 0, 0, 0.6)';
        ctx.fill();

        ctx.strokeStyle = isSelected ? '#3b82f6' : '#9ca3af';
        ctx.lineWidth = isSelected ? 3 / finalScale : 2 / finalScale;
        ctx.stroke();
        ctx.restore();

        if (isSelected) {
            const handleRadius = 10 / finalScale;
            corners.forEach(point => {
                ctx.beginPath();
                ctx.arc(point.x, point.y, handleRadius, 0, 2 * Math.PI);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.strokeStyle = '#1e3a8a';
                ctx.lineWidth = 2 / finalScale;
                ctx.stroke();
            });
        }
    });

    if (snapIndicatorRef.current) {
        const indicatorRadius = 8 / finalScale;
        ctx.beginPath();
        ctx.arc(snapIndicatorRef.current.x, snapIndicatorRef.current.y, indicatorRadius, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(59, 130, 246, 0.4)';
        ctx.fill();
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.5 / finalScale;
        ctx.stroke();
    }
    
    if (snapLineIndicatorRef.current) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(snapLineIndicatorRef.current.p1.x, snapLineIndicatorRef.current.p1.y);
        ctx.lineTo(snapLineIndicatorRef.current.p2.x, snapLineIndicatorRef.current.p2.y);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 3 / finalScale;
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore();
  }, [cornersToDraw, selectedBoxIndex, canvasLayout, viewTransform, applyEnhancements, onError, t]);

  useEffect(() => {
    const checkOpenCV = (callback) => {
        const interval = setInterval(() => {
            if (typeof cv !== 'undefined' && cv.imread) {
                clearInterval(interval);
                callback();
            }
        }, 100);
    };

    const image = new Image();
    image.src = imageDataUrl;
    imageRef.current = image;

    image.onload = () => {
        setStatus('detecting');
        checkOpenCV(() => {
            originalMatRef.current?.delete();
            edgedMatRef.current?.delete();
            
            originalMatRef.current = cv.imread(image);
            
            let gray = new cv.Mat();
            let blurred = new cv.Mat();
            let thresholded = new cv.Mat();
            let inverted = new cv.Mat();
            let kernel = cv.Mat.ones(3, 3, cv.CV_8U);
            let contourInput = new cv.Mat();
            
            cv.cvtColor(originalMatRef.current, gray, cv.COLOR_RGBA2GRAY, 0);
            cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
            cv.adaptiveThreshold(blurred, thresholded, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 11, 2);
            cv.bitwise_not(thresholded, inverted);
            cv.dilate(inverted, contourInput, kernel, new cv.Point(-1, -1), 1);
            
            edgedMatRef.current = new cv.Mat();
            cv.Canny(blurred, edgedMatRef.current, 75, 200);
            
            linesRef.current = findDocumentLines(edgedMatRef.current);
            let detectedCorners = findDocumentContours(contourInput, image.naturalWidth * image.naturalHeight);

            gray.delete();
            blurred.delete();
            thresholded.delete();
            inverted.delete();
            kernel.delete();
            contourInput.delete();

            if (!detectedCorners || detectedCorners.length === 0) {
                const w = image.naturalWidth;
                const h = image.naturalHeight;
                detectedCorners = [[
                    { x: w * 0.15, y: h * 0.15 }, { x: w * 0.85, y: h * 0.15 },
                    { x: w * 0.85, y: h * 0.85 }, { x: w * 0.15, y: h * 0.85 },
                ]];
            }
            const initialState = { 
                allCorners: detectedCorners, 
                selectedBoxIndex: null,
                enhancements,
            };
            setHistory([initialState]);
            setHistoryIndex(0);
            setStatus('ready');
        });
    };
    image.onerror = () => onError(t('error_load_image_for_edit'));
    return () => {
        originalMatRef.current?.delete();
        edgedMatRef.current?.delete();
        originalMatRef.current = null;
        edgedMatRef.current = null;
    };
  }, [imageDataUrl, onError, t, enhancements]);

  useEffect(() => {
    draw();
  }, [draw, currentState]);

  useEffect(() => {
    if (!magnifier.visible || !magnifierCanvasRef.current) return;
    
    const baseMat = originalMatRef.current;
    if (!baseMat || baseMat.isDeleted()) return;

    const canvas = magnifierCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const dpr = window.devicePixelRatio || 1;
    const size = 128;
    if (canvas.width !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const zoom = 4;
    const srcWidth = canvas.width / zoom;
    const srcHeight = canvas.height / zoom;
    const srcX = magnifier.imagePos.x - (srcWidth / (2 * dpr));
    const srcY = magnifier.imagePos.y - (srcHeight / (2 * dpr));
    
    let displayMat = applyEnhancements(baseMat);
    const tempCanvas = document.createElement('canvas');
    cv.imshow(tempCanvas, displayMat);
    displayMat.delete();

    ctx.drawImage(
        tempCanvas,
        srcX, srcY,
        srcWidth / dpr, srcHeight / dpr,
        0, 0,
        canvas.width, canvas.height
    );
    
    ctx.strokeStyle = 'rgba(255, 0, 0, 0.7)';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
  }, [magnifier, applyEnhancements]);


  const findSnapPoint = useCallback((point, searchRadius) => {
    if (!edgedMatRef.current) return null;

    const edgedMat = edgedMatRef.current;
    const { cols, rows } = edgedMat;
    let min_dist_sq = searchRadius * searchRadius;
    let snapPoint = null;

    const startX = Math.max(0, Math.floor(point.x - searchRadius));
    const endX = Math.min(cols - 1, Math.ceil(point.x + searchRadius));
    const startY = Math.max(0, Math.floor(point.y - searchRadius));
    const endY = Math.min(rows - 1, Math.ceil(point.y + searchRadius));

    for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
            if (edgedMat.ucharPtr(y, x)[0] !== 0) {
                const dist_sq = (x - point.x) ** 2 + (y - point.y) ** 2;
                if (dist_sq < min_dist_sq) {
                    min_dist_sq = dist_sq;
                    snapPoint = { x, y };
                }
            }
        }
    }
    return snapPoint;
  }, []);

  const findSnapLine = useCallback((edgeP1, edgeP2, searchRadius, angleTolerance) => {
    if (!linesRef.current) return null;

    const edgeMidpoint = { x: (edgeP1.x + edgeP2.x) / 2, y: (edgeP1.y + edgeP2.y) / 2 };
    const edgeAngle = Math.atan2(edgeP2.y - edgeP1.y, edgeP2.x - edgeP1.x);

    let bestLine = null;
    let minDistance = searchRadius;

    for (const line of linesRef.current) {
        const lineAngle = Math.atan2(line.p2.y - line.p1.y, line.p2.x - line.p1.x);
        
        let angleDiff = Math.abs(edgeAngle - lineAngle);
        if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;

        if (angleDiff <= angleTolerance) {
            const { p1: l1, p2: l2 } = line;
            const dx = l2.x - l1.x;
            const dy = l2.y - l1.y;
            
            if (dx === 0 && dy === 0) continue;
            
            const dist = Math.abs(dy * edgeMidpoint.x - dx * edgeMidpoint.y + l2.x * l1.y - l2.y * l1.x) / Math.hypot(dx, dy);
            
            if (dist < minDistance) {
                minDistance = dist;
                bestLine = line;
            }
        }
    }

    return bestLine;
  }, []);

  const getPointerPosition = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const touch = e.touches?.[0] || e.changedTouches?.[0];
    return {
        x: (touch ? touch.clientX : e.clientX) - rect.left,
        y: (touch ? touch.clientY : e.clientY) - rect.top
    };
  };

  const handlePointerDown = (e) => {
    if (status !== 'ready') return;
    const touches = e.touches;
    
    if (touches && touches.length === 2) {
        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };
        pinchState.current = { isPinching: true, initialDist: Math.hypot(p1.x - p2.x, p1.y - p2.y) };
        dragState.current.isDragging = false;
        panState.current.isPanning = false;
        return;
    }

    if (e.button === 1 || (e.button === 0 && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        panState.current = { isPanning: true, lastPos: getPointerPosition(e) };
        dragState.current.isDragging = false;
        return;
    }

    const pos = getPointerPosition(e);
    const { scale: baseScale, offsetX: baseOffsetX, offsetY: baseOffsetY } = canvasLayout;
    const finalScale = baseScale * viewTransform.scale;
    const finalOffsetX = baseOffsetX * viewTransform.scale + viewTransform.offset.x;
    const finalOffsetY = baseOffsetY * viewTransform.scale + viewTransform.offset.y;

    const imageCoords = {
        x: (pos.x - finalOffsetX) / finalScale,
        y: (pos.y - finalOffsetY) / finalScale
    };

    const hitRadius = 20 / finalScale;

    if (selectedBoxIndex !== null) {
        const corners = allCorners[selectedBoxIndex];
        for (let i = 0; i < corners.length; i++) {
            if (Math.hypot(imageCoords.x - corners[i].x, imageCoords.y - corners[i].y) < hitRadius) {
                dragState.current = { isDragging: true, type: 'corner', boxIndex: selectedBoxIndex, target: i, offset: pos };
                setDraggedCorners(JSON.parse(JSON.stringify(allCorners)));
                setMagnifier(prev => ({ ...prev, visible: true }));
                return;
            }
        }
        for (let i = 0; i < corners.length; i++) {
             const p1 = corners[i];
             const p2 = corners[(i + 1) % 4];
             const dx = p2.x - p1.x, dy = p2.y - p1.y;
             const lenSq = dx * dx + dy * dy;
             let t = 0;
             if (lenSq !== 0) t = Math.max(0, Math.min(1, ((imageCoords.x - p1.x) * dx + (imageCoords.y - p1.y) * dy) / lenSq));
             const closest = { x: p1.x + t * dx, y: p1.y + t * dy };
             if (Math.hypot(imageCoords.x - closest.x, imageCoords.y - closest.y) < hitRadius) {
                 dragState.current = { isDragging: true, type: 'edge', boxIndex: selectedBoxIndex, target: [i, (i + 1) % 4], offset: pos };
                 setDraggedCorners(JSON.parse(JSON.stringify(allCorners)));
                 return;
             }
        }
    }

    for (let i = allCorners.length - 1; i >= 0; i--) {
        if (isPointInPolygon(imageCoords, allCorners[i])) {
            if (i !== selectedBoxIndex) {
                 updateHistory({ selectedBoxIndex: i });
            }
            dragState.current = { isDragging: true, type: 'all', boxIndex: i, target: null, offset: pos };
            setDraggedCorners(JSON.parse(JSON.stringify(allCorners)));
            return;
        }
    }

    if (selectedBoxIndex !== null) {
      updateHistory({ selectedBoxIndex: null });
    }
  };

  const handlePointerMove = (e) => {
    const touches = e.touches;

    if (touches && touches.length === 2 && pinchState.current.isPinching) {
        e.preventDefault();
        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };
        const currentDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        
        const scaleFactor = currentDist / pinchState.current.initialDist;
        pinchState.current.initialDist = currentDist;

        const rect = canvasRef.current.getBoundingClientRect();
        const midpoint = { x: (p1.x + p2.x) / 2 - rect.left, y: (p1.y + p2.y) / 2 - rect.top };

        setViewTransform(prev => {
            const newScale = prev.scale * scaleFactor;
            const clampedScale = Math.max(0.5, Math.min(10, newScale));

            const worldX = (midpoint.x - prev.offset.x) / prev.scale;
            const worldY = (midpoint.y - prev.offset.y) / prev.scale;

            const newOffsetX = midpoint.x - worldX * clampedScale;
            const newOffsetY = midpoint.y - worldY * clampedScale;
            
            return { scale: clampedScale, offset: { x: newOffsetX, y: newOffsetY } };
        });
        return;
    }

    if (panState.current.isPanning) {
        e.preventDefault();
        const pos = getPointerPosition(e);
        const dx = pos.x - panState.current.lastPos.x;
        const dy = pos.y - panState.current.lastPos.y;
        setViewTransform(prev => ({
            ...prev,
            offset: { x: prev.offset.x + dx, y: prev.offset.y + dy }
        }));
        panState.current.lastPos = pos;
        return;
    }

    if (!dragState.current.isDragging || !draggedCorners) {
        snapIndicatorRef.current = null;
        snapLineIndicatorRef.current = null;
        return;
    };
    e.preventDefault();

    const pos = getPointerPosition(e);
    const { scale: baseScale } = canvasLayout;
    if (baseScale === 0) return;
    const finalScale = baseScale * viewTransform.scale;

    const dx = (pos.x - dragState.current.offset.x) / finalScale;
    const dy = (pos.y - dragState.current.offset.y) / finalScale;

    const { type, boxIndex } = dragState.current;

    setDraggedCorners(prevDraggedCorners => {
        if (!prevDraggedCorners) return null;
        const newDraggedCorners = JSON.parse(JSON.stringify(prevDraggedCorners));
        const corners = newDraggedCorners[boxIndex];
        const { naturalWidth: imageWidth, naturalHeight: imageHeight } = imageRef.current;

        if (type === 'corner') {
            snapLineIndicatorRef.current = null;
            snapIndicatorRef.current = null;
            const cornerIdx = dragState.current.target;
            
            let newX = corners[cornerIdx].x + dx;
            let newY = corners[cornerIdx].y + dy;

            const clampedX = Math.max(0, Math.min(newX, imageWidth));
            const clampedY = Math.max(0, Math.min(newY, imageHeight));
            corners[cornerIdx].x = clampedX;
            corners[cornerIdx].y = clampedY;

            setMagnifier({ visible: true, pos: pos, imagePos: { x: clampedX, y: clampedY } });
        } else if (type === 'edge') {
            snapIndicatorRef.current = null;
            const edgeIndices = dragState.current.target;
            const p1 = corners[edgeIndices[0]];
            const p2 = corners[edgeIndices[1]];

            const newP1 = { x: p1.x + dx, y: p1.y + dy };
            const newP2 = { x: p2.x + dx, y: p2.y + dy };
            
            const SNAP_RADIUS = 20;
            const ANGLE_TOLERANCE = Math.PI / 18; // 10 degrees

            const snapLine = findSnapLine(newP1, newP2, SNAP_RADIUS, ANGLE_TOLERANCE);

            if (snapLine) {
                snapLineIndicatorRef.current = snapLine;

                const { p1: l1, p2: l2 } = snapLine;
                const lineDx = l2.x - l1.x;
                const lineDy = l2.y - l1.y;
                const lineAngle = Math.atan2(lineDy, lineDx);
                
                const A = l1.y - l2.y, B = l2.x - l1.x;
                const C = l1.x * l2.y - l2.x * l1.y;
                const den = A * A + B * B;

                const midPoint = { x: (newP1.x + newP2.x) / 2, y: (newP1.y + newP2.y) / 2 };
                
                let projectedMidpoint = midPoint;
                if (den !== 0) {
                    const k = (A * midPoint.x + B * midPoint.y + C) / den;
                    projectedMidpoint = { x: midPoint.x - k * A, y: midPoint.y - k * B };
                }

                const edgeLen = Math.hypot(p1.x - p2.x, p1.y - p2.y);
                const halfEdgeVec = {
                    x: (edgeLen / 2) * Math.cos(lineAngle),
                    y: (edgeLen / 2) * Math.sin(lineAngle),
                };

                const finalP1 = { x: projectedMidpoint.x - halfEdgeVec.x, y: projectedMidpoint.y - halfEdgeVec.y };
                const finalP2 = { x: projectedMidpoint.x + halfEdgeVec.x, y: projectedMidpoint.y + halfEdgeVec.y };
                
                const checkBounds = (p) => ({
                    x: Math.max(0, Math.min(p.x, imageWidth)),
                    y: Math.max(0, Math.min(p.y, imageHeight)),
                });

                corners[edgeIndices[0]] = checkBounds(finalP1);
                corners[edgeIndices[1]] = checkBounds(finalP2);

            } else {
                snapLineIndicatorRef.current = null;
                const pointsToMove = edgeIndices;
                let shiftX = 0, shiftY = 0;
                const currentPoints = pointsToMove.map(idx => corners[idx]);
                const minX = Math.min(...currentPoints.map(p => p.x)) + dx;
                const maxX = Math.max(...currentPoints.map(p => p.x)) + dx;
                const minY = Math.min(...currentPoints.map(p => p.y)) + dy;
                const maxY = Math.max(...currentPoints.map(p => p.y)) + dy;

                if (minX < 0) shiftX = -minX; else if (maxX > imageWidth) shiftX = imageWidth - maxX;
                if (minY < 0) shiftY = -minY; else if (maxY > imageHeight) shiftY = imageHeight - maxY;
                
                pointsToMove.forEach(idx => {
                    corners[idx].x += dx + shiftX;
                    corners[idx].y += dy + shiftY;
                });
            }
        } else { // type === 'all'
            snapIndicatorRef.current = null;
            snapLineIndicatorRef.current = null;
            const pointsToMove = [0, 1, 2, 3];
            
            let shiftX = 0, shiftY = 0;
            const currentPoints = pointsToMove.map(idx => corners[idx]);
            const minX = Math.min(...currentPoints.map(p => p.x)) + dx;
            const maxX = Math.max(...currentPoints.map(p => p.x)) + dx;
            const minY = Math.min(...currentPoints.map(p => p.y)) + dy;
            const maxY = Math.max(...currentPoints.map(p => p.y)) + dy;

            if (minX < 0) shiftX = -minX; else if (maxX > imageWidth) shiftX = imageWidth - maxX;
            if (minY < 0) shiftY = -minY; else if (maxY > imageHeight) shiftY = imageHeight - maxY;
            
            pointsToMove.forEach(idx => {
                corners[idx].x += dx + shiftX;
                corners[idx].y += dy + shiftY;
            });
        }
        return newDraggedCorners;
    });

    dragState.current.offset = pos;
  };
  
  const handlePointerUp = () => {
    setMagnifier(prev => ({ ...prev, visible: false }));
    snapIndicatorRef.current = null;
    snapLineIndicatorRef.current = null;
    if (dragState.current.isDragging && draggedCorners) {
        updateHistory({ allCorners: draggedCorners });
        setDraggedCorners(null);
    }
    dragState.current.isDragging = false;
    panState.current.isPanning = false;
    pinchState.current.isPinching = false;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const pos = getPointerPosition(e);
    const zoomFactor = 1.1;
    
    setViewTransform(prev => {
        const newScale = e.deltaY < 0 ? prev.scale * zoomFactor : prev.scale / zoomFactor;
        const clampedScale = Math.max(0.5, Math.min(10, newScale));

        const worldX = (pos.x - prev.offset.x) / prev.scale;
        const worldY = (pos.y - prev.offset.y) / prev.scale;

        const newOffsetX = pos.x - worldX * clampedScale;
        const newOffsetY = pos.y - worldY * clampedScale;
        
        return { scale: clampedScale, offset: { x: newOffsetX, y: newOffsetY } };
    });
  };

  const handleProcessImage = async (aspectRatio) => {
    if (allCorners.length === 0 || !imageRef.current) {
      onError(t('error_no_documents_selected'));
      return;
    }
    
    const baseMat = originalMatRef.current;
    if (!baseMat) {
        onError(t('error_source_image_not_ready'));
        return;
    }
    
    setStatus('processing');
    try {
      let finalMat = applyEnhancements(baseMat);
      const tempCanvas = document.createElement('canvas');
      cv.imshow(tempCanvas, finalMat);
      finalMat.delete();

      const tempImage = new Image();
      await new Promise(resolve => {
        tempImage.onload = resolve;
        tempImage.src = tempCanvas.toDataURL();
      });

      const processedUrls = await Promise.all(
          allCorners.map(corners => perspectiveTransformAndCrop(tempImage, corners, aspectRatio))
      );
      
      onComplete(processedUrls);
    } catch (err) {
      console.error("Error during image processing:", err);
      onError(t('error_transform_images'));
    }
  };

  const handleDoubleClick = useCallback((e) => {
    if (status !== 'ready') return;
    
    const pos = getPointerPosition(e);
    const { scale: baseScale, offsetX: baseOffsetX, offsetY: baseOffsetY } = canvasLayout;
    if (baseScale === 0) return;

    const finalScale = baseScale * viewTransform.scale;
    const finalOffsetX = baseOffsetX * viewTransform.scale + viewTransform.offset.x;
    const finalOffsetY = baseOffsetY * viewTransform.scale + viewTransform.offset.y;

    const imageCoords = {
        x: (pos.x - finalOffsetX) / finalScale,
        y: (pos.y - finalOffsetY) / finalScale
    };

    for (let i = allCorners.length - 1; i >= 0; i--) {
        if (isPointInPolygon(imageCoords, allCorners[i])) {
            updateHistory({ selectedBoxIndex: i });
            return;
        }
    }
  }, [status, canvasLayout, viewTransform, allCorners, updateHistory]);


  const statusMessages = {
    loading: t('loading_opencv'),
    detecting: t('detecting_documents'),
    processing: t('applying_correction'),
    ready: "",
    error: t('error_an_error_occurred')
  };
  
  const spinnerMessage = isAutoEnhancing ? t('auto_enhancing') : statusMessages[status];

  return (
    React.createElement('div', { className: "w-full h-full flex items-center justify-center bg-white dark:bg-black" },
      React.createElement('div', { className: "relative w-full h-full cursor-grab active:cursor-grabbing overflow-hidden" },
        React.createElement('canvas', { 
          ref: canvasRef, 
          className: "w-full h-full",
          onMouseDown: handlePointerDown,
          onTouchStart: handlePointerDown,
          onMouseMove: handlePointerMove,
          onTouchMove: handlePointerMove,
          onMouseUp: handlePointerUp,
          onMouseLeave: handlePointerUp,
          onTouchEnd: handlePointerUp,
          onTouchCancel: handlePointerUp,
          onWheel: handleWheel,
          onDoubleClick: handleDoubleClick
        }),
        magnifier.visible && (
            React.createElement('div', { 
                className: "absolute border-2 border-white bg-black rounded-full shadow-lg overflow-hidden",
                style: { 
                    width: '128px',
                    height: '128px',
                    left: magnifier.pos.x,
                    top: magnifier.pos.y,
                    transform: 'translate(20px, -80px)',
                    pointerEvents: 'none'
                }
            },
                React.createElement('canvas', { ref: magnifierCanvasRef, className: "w-full h-full" })
            )
        ),
        (status !== 'ready' || isAutoEnhancing) && (
          React.createElement('div', { className: "absolute inset-0 bg-white/75 dark:bg-black/75 flex flex-col items-center justify-center" },
            React.createElement(Spinner),
            React.createElement('p', { className: "mt-4 text-lg font-medium text-gray-900 dark:text-white" }, spinnerMessage)
          )
        )
      )
    )
  );
});

export default EditView;