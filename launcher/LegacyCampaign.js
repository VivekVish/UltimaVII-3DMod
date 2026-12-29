// Only the hidden migration view executes this script. Read the existing
// IDBFS volume without starting Exult or creating a new database.
(() => {
  const send = value => window.chrome.webview.postMessage(value);
  const root = '/first-person';
  function base64(bytes) {
    if (bytes.toBase64) return bytes.toBase64();
    let raw = '';
    for (let i = 0; i < bytes.length; i += 32768)
      raw += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(raw);
  }

  async function read() {
    if (!(await indexedDB.databases()).some(db => db.name === root)) return 0;
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(root);
      request.onupgradeneeded = () => request.transaction.abort();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      return await new Promise((resolve, reject) => {
        let count = 0;
        const tx = db.transaction('FILE_DATA', 'readonly');
        tx.onabort = () => reject(tx.error || Error('Could not read the old WebGL campaign.'));
        tx.oncomplete = () => resolve(count);
        const request = tx.objectStore('FILE_DATA').openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          try {
            const path = cursor.key;
            const {mode, timestamp, contents} = cursor.value;
            // Native saves reconstruct directories from their file paths.
            if ((mode & 0xf000) !== 0x4000) {
              if (typeof path !== 'string' || /[\r\n]/.test(path) ||
                  (mode & 0xf000) !== 0x8000 || !(contents instanceof Uint8Array))
                throw Error('Unexpected entry in the old WebGL campaign.');
              send('file\n' + path + '\n' + timestamp.getTime() + '\n' + base64(contents));
              count++;
            }
            cursor.continue();
          } catch (error) { reject(error); tx.abort(); }
        };
      });
    } finally { db.close(); }
  }

  async function copy() {
    await navigator.locks.request('u7-first-person-saves', {ifAvailable:true}, async lock => {
      if (!lock) throw Error('Close the open WebGL game before sharing saves.');
      const count = await read();
      const settings = {};
      for (const key of ['u7.3d.controls', 'u7.3d.readingSize', 'u7.3d.destination']) {
        const value = localStorage.getItem(key);
        if (value !== null) settings[key] = value;
      }
      send('done\n' + count + '\n' + JSON.stringify(settings));
      // Keep the old writer lock until the host commits and closes this view.
      await new Promise(() => {});
    });
  }
  copy().catch(error => send('error\n' + error.message));
})();
