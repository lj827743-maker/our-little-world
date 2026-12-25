export async function openDetector(opts = {}) {
  const preferCpu = !!opts.preferCpu;
  if (window.Worker && window.OffscreenCanvas && window.createImageBitmap) {
    let worker, pending, timer;
    function finish(error, message) {
      clearTimeout(timer);
      if (pending) {
        const { resolve, reject } = pending;
        pending = null;
        if (error) reject(error);
        else resolve(message);
      }
    }
    function call(message, transfer = [], timeout = 5000) {
      return new Promise((resolve, reject) => {
        pending = { resolve, reject };
        timer = setTimeout(() => finish(new Error('识别超时')), timeout);
        worker.postMessage(message, transfer);
      });
    }
    try {
      worker = new Worker(new URL('./hand-worker.js', import.meta.url));
      worker.onmessage = ({ data }) => finish(data.error && new Error(data.error), data);
      worker.onerror = () => finish(new Error('后台识别不可用'));
      const init = await call({ preferCpu }, [], 14000);
      const delegate = init?.delegate || (preferCpu ? 'CPU' : 'GPU');
      return {
        mode: 'worker',
        delegate,
        interval: delegate === 'GPU' ? 16 : 28,
        async scan(video, time) {
          // Resize directly inside createImageBitmap for blazing GPU/CPU hand inference!
          let bitmap;
          try {
            bitmap = await createImageBitmap(video, { resizeWidth: 320, resizeHeight: 240, resizeQuality: 'low' });
          } catch {
            bitmap = await createImageBitmap(video);
          }
          try {
            return (await call({ bitmap, time }, [bitmap])).hands;
          } finally {
            bitmap.close();
          }
        },
        close() {
          worker.terminate();
          finish(new Error('识别已关闭'));
        },
      };
    } catch (workerErr) {
      console.warn('[HandGesture] Worker unavailable, falling back to main thread:', workerErr);
      worker?.terminate();
      clearTimeout(timer);
    }
  }
  const { loadHandModel } = await import('./hand-model.js');
  const loaded = await loadHandModel(false, preferCpu);
  return {
    mode: 'main',
    delegate: loaded.delegate,
    interval: loaded.delegate === 'GPU' ? 24 : 70,
    scan: (video, time) => loaded.detector.detectForVideo(video, time).landmarks,
    close: () => loaded.detector.close(),
  };
}
