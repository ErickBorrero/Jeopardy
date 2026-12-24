import { CanvasTexture } from 'three';

// A texture from a picture painted on a canvas. It holds on to the pixels, not the canvas: when a browser's
// graphics crash every canvas is wiped, and the picture would come back black.
export default function painted(canvas) {
  return new CanvasTexture(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height));
}
