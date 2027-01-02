/* Toolkit Pro — writes received files straight to the browser's private disk space (OPFS),
   so a large transfer never has to fit in memory. */
'use strict';

let dir = null;
const files = []; // { size, written, handle }

const handlers = {
  async open({ name, sizes }) {
    const root = await navigator.storage.getDirectory();
    const all = await root.getDirectoryHandle('transfer', { create: true });
    dir = await all.getDirectoryHandle(name, { create: true });
    for (const [i, size] of sizes.entries()) {
      files.push({ size, written: 0, handle: null });
      if (!size || !i) {
        const handle = await (await dir.getFileHandle(String(i), { create: true })).createSyncAccessHandle(); // fails here where it is not supported
        handle.close();
      }
    }
    postMessage({ t: 'opened' });
  },

  async write({ file, at, data }) {
    const f = files[file];
    if (!f.handle) f.handle = await (await dir.getFileHandle(String(file), { create: true })).createSyncAccessHandle();
    for (let done = 0; done < data.byteLength;) {
      const n = f.handle.write(data.subarray(done), { at: at + done });
      if (!n) throw new DOMException('Disk full', 'QuotaExceededError');
      done += n;
    }
    f.written += data.byteLength;
    if (f.written === f.size) { f.handle.flush(); f.handle.close(); f.handle = null; }
    postMessage({ t: 'wrote', n: data.byteLength });
  }
};

let queue = Promise.resolve();
onmessage = e => {
  queue = queue.then(() => handlers[e.data.t](e.data)).catch(err => postMessage({ t: 'error', name: err.name }));
};
