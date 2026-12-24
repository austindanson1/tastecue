// Compiled into the integration bundle only. Check paints inside each frame,
// while keeping all frame contents opaque to the production page.
(() => {
  if (window === window.top) {
    window.sampled = [];
    addEventListener('message', (e) => {
      if (e.origin === 'null' && e.data?.type === 'frame-test') window.sampled.push(e.data);
    });
    return;
  }
  let frames = 0,
    err = '';
  addEventListener('error', (e) => {
    err = String(e.message).slice(0, 80);
  });
  const record = () => {
    if (++frames < 10) requestAnimationFrame(record);
  };
  requestAnimationFrame(record);
  setTimeout(
    () =>
      requestAnimationFrame(() => {
        const canvas = document.querySelector('canvas');
        const small = document.createElement('canvas');
        small.width = small.height = 24;
        const ctx = small.getContext('2d');
        let colors = 0;
        try {
          ctx.drawImage(canvas, 0, 0, 24, 24);
          const pixels = ctx.getImageData(0, 0, 24, 24).data;
          colors = new Set(new Uint32Array(pixels.buffer)).size;
        } catch (e) {
          err = e.name;
        }
        window.parent.postMessage(
          { type: 'frame-test', frames, err, colors, drawn: colors > 16, hidden: document.hidden },
          '*',
        );
      }),
    1500,
  );
})();
