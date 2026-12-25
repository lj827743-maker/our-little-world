let detector;
let delegate = 'CPU';
self.onmessage = async ({ data }) => {
  try {
    if (!detector) {
      const { loadHandModel } = await import('./hand-model.js');
      const loaded = await loadHandModel(true, !!data?.preferCpu);
      detector = loaded.detector;
      delegate = loaded.delegate;
      self.postMessage({ ready: true, delegate });
    } else {
      const hands = detector.detectForVideo(data.bitmap, data.time).landmarks;
      self.postMessage({ hands });
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  } finally {
    data.bitmap?.close();
  }
};
