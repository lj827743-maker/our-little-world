import { FilesetResolver, HandLandmarker } from 'https://cccwinp.github.io/flight-to-2027/vendor/mediapipe/vision_bundle.mjs';
export async function loadHandModel(worker = false, preferCpu = false) {
  const root = new URL('https://cccwinp.github.io/flight-to-2027/vendor/');
  const vision = await FilesetResolver.forVisionTasks(new URL('mediapipe/wasm', root).href);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: new URL('hand_landmarker.task', root).href, delegate },
    runningMode: 'VIDEO',
    numHands: 1,
    ...(worker ? { canvas: new OffscreenCanvas(320, 240) } : {}),
  });
  // Discrete GPUs (RTX / Radeon RX / Apple M) fly on GPU delegate;
  // Integrated GPUs (Intel Iris Xe / UHD) & mobile avoid WebGL2 contention with Three.js by running CPU inside the dedicated Web Worker!
  const order = preferCpu ? ['CPU', 'GPU'] : ['GPU', 'CPU'];
  let lastErr;
  for (const delegate of order) {
    try {
      const detector = await HandLandmarker.createFromOptions(vision, options(delegate));
      return { detector, delegate };
    } catch (err) {
      lastErr = err;
      console.warn(`[HandGesture] ${delegate} delegate unavailable, trying fallback:`, err);
    }
  }
  throw lastErr || new Error('HandLandmarker init failed');
}
