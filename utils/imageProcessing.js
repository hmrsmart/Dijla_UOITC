const ASPECT_RATIOS = {
  a4_portrait: 210 / 297,
  a4_landscape: 297 / 210,
  letter_portrait: 8.5 / 11,
  letter_landscape: 11 / 8.5,
};

export const dataURLtoBlob = (dataurl) => {
    const arr = dataurl.split(',');
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
};

const orderCorners = (corners) => {
    const sortedY = [...corners].sort((a, b) => a.y - b.y);
    const topPoints = sortedY.slice(0, 2).sort((a, b) => a.x - b.x);
    const bottomPoints = sortedY.slice(2, 4).sort((a, b) => a.x - b.x);
    return [topPoints[0], topPoints[1], bottomPoints[1], bottomPoints[0]]; // tl, tr, br, bl
};

export const findDocumentContours = (edgedMat, imageArea) => {
    if (!cv) {
        console.error("OpenCV is not loaded.");
        return [];
    }

    try {
        let contours = new cv.MatVector();
        let hierarchy = new cv.Mat();
        // Use RETR_EXTERNAL to only retrieve the outermost contours, ignoring nested ones.
        cv.findContours(edgedMat, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        
        hierarchy.delete();

        const foundDocs = [];
        for (let i = 0; i < contours.size(); ++i) {
            const contour = contours.get(i);
            const area = cv.contourArea(contour, false);

            if (area < imageArea * 0.01) { // Filter out small contours
                contour.delete();
                continue;
            }

            const peri = cv.arcLength(contour, true);
            let approx = new cv.Mat();
            cv.approxPolyDP(contour, approx, 0.02 * peri, true);
            
            if (approx.rows === 4) {
                const points = Array.from({ length: 4 }, (_, j) => ({
                    x: approx.data32S[j * 2],
                    y: approx.data32S[j * 2 + 1]
                }));
                foundDocs.push(orderCorners(points));
            }
            approx.delete();
            contour.delete();
        }
        
        contours.delete();
        return foundDocs;
    } catch (err) {
        console.error("OpenCV error in findDocumentContours:", err);
        return [];
    }
};

export const findDocumentLines = (edgedMat) => {
    if (!cv) {
        console.error("OpenCV is not loaded.");
        return [];
    }
    try {
        const lines = new cv.Mat();
        const imageWidth = edgedMat.cols;
        const minLineLength = imageWidth * 0.1; 
        const maxLineGap = 10;
        const threshold = 50; 

        cv.HoughLinesP(edgedMat, lines, 1, Math.PI / 180, threshold, minLineLength, maxLineGap);

        const foundLines = [];
        for (let i = 0; i < lines.rows; ++i) {
            const [x1, y1, x2, y2] = lines.data32S.subarray(i * 4, i * 4 + 4);
            foundLines.push({ p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } });
        }
        lines.delete();
        return foundLines;

    } catch (err) {
        console.error("OpenCV error in findDocumentLines:", err);
        return [];
    }
};

const distance = (p1, p2) => Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);

export const perspectiveTransformAndCrop = (image, corners, aspectRatio) => {
  return new Promise((resolve, reject) => {
    if (!cv) return reject(new Error("OpenCV is not loaded."));

    try {
        const ordered = orderCorners(corners);
        const [tl, tr, br, bl] = ordered;

        let finalWidth;
        let finalHeight;

        if (aspectRatio === 'a4_portrait') {
            finalWidth = 1240;
            finalHeight = 1754;
        } else if (aspectRatio === 'a4_landscape') {
            finalWidth = 1754;
            finalHeight = 1240;
        } else {
            const widthA = distance(br, bl);
            const widthB = distance(tr, tl);
            const initialWidth = Math.max(widthA, widthB);
    
            const heightA = distance(tr, br);
            const heightB = distance(tl, bl);
            const initialHeight = Math.max(heightA, heightB);

            finalWidth = initialWidth;
            finalHeight = initialHeight;
    
            const targetRatio = ASPECT_RATIOS[aspectRatio];
            if (aspectRatio !== 'none' && targetRatio) {
                finalWidth = initialWidth;
                finalHeight = Math.round(initialWidth / targetRatio);
            }
        }

        const destCorners = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, finalWidth, 0, finalWidth, finalHeight, 0, finalHeight]);
        const srcCorners = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);

        const M = cv.getPerspectiveTransform(srcCorners, destCorners);
        const src = cv.imread(image);
        const warped = new cv.Mat();
        const dsize = new cv.Size(finalWidth, finalHeight);
        cv.warpPerspective(src, warped, M, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
        
        const canvas = document.createElement('canvas');
        cv.imshow(canvas, warped);

        src.delete(); warped.delete(); M.delete(); srcCorners.delete(); destCorners.delete();

        resolve(canvas.toDataURL('image/jpeg', 0.7));
    } catch (err) {
        console.error("OpenCV error in perspectiveTransformAndCrop:", err);
        reject(new Error("Failed to apply perspective transform."));
    }
  });
};

export const getAutoEnhancementsOpenCV = (imageDataUrl) => {
    return new Promise((resolve, reject) => {
      const checkOpenCV = () => {
          if (typeof cv !== 'undefined' && cv.imread) {
              loadImage();
          } else {
              setTimeout(checkOpenCV, 100);
          }
      };
        
      const loadImage = () => {
          const image = new Image();
          image.src = imageDataUrl;
          image.onload = () => {
              let src, gray, hist, mask, grayVec;
              try {
                  src = cv.imread(image);
                  gray = new cv.Mat();
                  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY, 0);
  
                  grayVec = new cv.MatVector();
                  grayVec.push_back(gray);
                  hist = new cv.Mat();
                  mask = new cv.Mat();
                  cv.calcHist(grayVec, [0], mask, hist, [256], [0, 256]);
  
                  const totalPixels = gray.rows * gray.cols;
                  const clipPercent = 0.01;
                  const clipAmount = totalPixels * clipPercent;
  
                  let minVal = 0;
                  let maxVal = 255;
                  
                  let cumulative = 0;
                  for (let i = 0; i < 256; i++) {
                      cumulative += hist.data32F[i];
                      if (cumulative >= clipAmount) {
                          minVal = i;
                          break;
                      }
                  }
  
                  cumulative = 0;
                  for (let i = 255; i >= 0; i--) {
                      cumulative += hist.data32F[i];
                      if (cumulative >= clipAmount) {
                          maxVal = i;
                          break;
                      }
                  }
                  
                  if (minVal >= maxVal) {
                      resolve({ brightness: 0, contrast: 1 });
                      return;
                  }
  
                  const contrast = 255.0 / (maxVal - minVal);
                  const brightness = -minVal * contrast;
  
                  const uiBrightness = Math.round((brightness / 255) * 100);
                  const uiContrast = contrast;
  
                  resolve({
                      brightness: Math.max(-100, Math.min(100, uiBrightness)),
                      contrast: Math.max(0.5, Math.min(3.0, uiContrast)),
                  });
              } catch (err) {
                  console.error("OpenCV error in getAutoEnhancementsOpenCV:", err);
                  reject(new Error("Failed to calculate auto-enhancements with OpenCV."));
              } finally {
                  src?.delete();
                  gray?.delete();
                  hist?.delete();
                  mask?.delete();
                  grayVec?.delete();
              }
          };
          image.onerror = () => {
              reject(new Error("Failed to load image for auto-enhancement."));
          };
      };
      
      checkOpenCV();
    });
  };