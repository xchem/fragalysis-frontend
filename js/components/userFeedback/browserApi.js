import domtoimage from 'dom-to-image-more';
import { captureCardFrames } from '../preview/review/reviewCardCameras';
/* Getting image from screen capture or  */

const captureSnapshotNode = (node, width, height, viewerAdapter, cardFrames) => {
  const renderer = viewerAdapter?.getRendererElement();
  const capture = image =>
    domtoimage.toPng(node, {
      width,
      height,
      filter: original => !(original.tagName === 'IFRAME' && cardFrames?.has(original.parentNode)),
      adjustClonedNode: (original, clone, afterChildren) => {
        if (afterChildren && cardFrames?.has(original)) {
          const img = document.createElement('img');
          img.src = cardFrames.get(original);
          img.style.cssText = 'display:block;width:100%;height:100%';
          clone.appendChild(img);
        }
        // dom-to-image converts canvases to images. Substitute the frozen frame
        // only in its clone, retaining labels/overlays and the live viewer DOM.
        if (image && original === renderer && !afterChildren) {
          // Its first load already removed dom-to-image's temporary SVG.
          // Replacing src must not run those one-shot cleanup handlers again.
          clone.onload = null;
          clone.onerror = null;
          clone.src = image;
        }
      },
      style: {
        // neutralize DPR scaling and ensure layout size matches our width/height
        transform: 'scale(1)',
        transformOrigin: 'top left',
        width: `${width}px`,
        height: `${height}px`
      }
    });

  return viewerAdapter ? viewerAdapter.captureImage({ capture }) : capture();
};

export const captureScreenOfSnapshotNglScreen = viewerAdapter => async dispatch => {
  const node = document.getElementById('major_view');
  if (!node) return null;

  // Force pixel ratio = 1 to avoid huge canvases on HiDPI
  return captureSnapshotNode(node, node.scrollWidth, node.scrollHeight, viewerAdapter);
};

export const captureScreenOfSnapshotFullScreen = viewerAdapter => async (dispatch, getState) => {
  const node = document.documentElement; // whole page, not just body
  const width = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0);
  const height = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);

  return captureSnapshotNode(node, width, height, viewerAdapter, await captureCardFrames(getState));
};

export const rescaleImage = async (imageDataUrl, width, height) => {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // safe if same-origin or data URL
  img.src = imageDataUrl;

  // Wait for the image to fully load and decode
  if (img.decode) {
    await img.decode();
  } else {
    await new Promise(resolve => {
      img.onload = () => resolve();
    });
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Draw the image to fill the entire canvas
  ctx.drawImage(img, 0, 0, width, height);

  // Return resized image as data URL
  return canvas.toDataURL('image/png');
};
