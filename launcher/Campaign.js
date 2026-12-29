// Loaded only by the desktop host, before the game's scripts. Ordinary
// browser tabs keep their own IndexedDB and never see this bridge.
(function installCampaign(url, initial) {
  if (window !== top || location.href !== url) return;
  const host = window.chrome.webview;
  const root = '/first-person';
  const prefix = 'u7:campaign:';
  function encode(bytes) {
    if (bytes.toBase64) return bytes.toBase64();
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768)
      text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }
  function decode(text) {
    return Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) : Uint8Array.from(atob(text), c => c.charCodeAt(0));
  }

  // Keep a tab-local copy across "Return to title". Leave the old WebView
  // settings intact. Never expose other browser storage to the host.
  const keys = ['u7.3d.controls', 'u7.3d.readingSize', 'u7.3d.destination'];
  const storage = window.localStorage;
  const preference = 'u7.campaign.preferences';
  const settings = JSON.parse(sessionStorage.getItem(preference) ||
    (initial ? new TextDecoder().decode(decode(initial)) : '{}'));
  function remember() {
    sessionStorage.setItem(preference, JSON.stringify(settings));
  }
  Object.defineProperty(window, 'localStorage', {configurable:true, value:new Proxy(storage, {
    get(target, key) {
      if (key === 'getItem') return name => keys.includes(name) ? settings[name] ?? null : target.getItem(name);
      if (key === 'setItem') return (name, value) => {
        if (!keys.includes(name)) return target.setItem(name, value);
        settings[name] = String(value);
        remember();
      };
      if (key === 'removeItem') return name => {
        if (!keys.includes(name)) return target.removeItem(name);
        delete settings[name];
        remember();
      };
      const result = target[key];
      return typeof result === 'function' ? result.bind(target) : result;
    }
  })});

  let serial = 0;
  function send(payload) {
    const tag = prefix + (++serial) + '\n';
    return new Promise((resolve, reject) => {
      const receive = ({data}) => {
        if (typeof data !== 'string' || !data.startsWith(tag)) return;
        host.removeEventListener('message', receive);
        const result = data.slice(tag.length);
        if (result[0] === '!') reject(Error(result.slice(1)));
        else resolve(result);
      };
      host.addEventListener('message', receive);
      try { host.postMessage(tag + payload); }
      catch (error) { host.removeEventListener('message', receive); reject(error); }
    });
  }

  window.ultimaCampaign = fs => {
    let committed;
    async function restore() {
      const rows = await send('read');
      const previous = new Map();
      for (const row of rows ? rows.split('\n') : []) {
        const [path, stamp, data] = row.split('\t');
        const modified = Number(stamp), bytes = decode(data);
        fs.mkdirTree(path.slice(0, path.lastIndexOf('/')));
        fs.writeFile(path, bytes);
        fs.utime(path, modified, modified);
        previous.set(path, {modified, bytes});
      }
      committed = previous;
    }
    async function save() {
      if (!committed) throw Error('The campaign has not finished loading.');
      const next = new Map(), changes = [];
      function visit(dir) {
        for (const name of fs.readdir(dir)) {
          if (name === '.' || name === '..') continue;
          const path = dir + '/' + name, info = fs.lstat(path);
          if (fs.isDir(info.mode)) { visit(path); continue; }
          if (!fs.isFile(info.mode) || /[\t\r\n]/.test(path)) throw Error('Invalid campaign file.');
          const modified = info.mtime.getTime(), previous = committed.get(path);
          const bytes = fs.readFile(path);
          if (previous && previous.modified === modified && bytes.length === previous.bytes.length) {
            let i = 0;
            while (i < bytes.length && bytes[i] === previous.bytes[i]) i++;
            if (i === bytes.length) { next.set(path, previous); continue; }
          }
          next.set(path, {modified, bytes});
          changes.push(path + '\t' + modified + '\t' + encode(bytes));
        }
      }
      visit(root);
      for (const path of committed.keys()) if (!next.has(path)) changes.push(path);
      // A single request represents a whole snapshot. Advance the baseline
      // only on a confirmed SQLite commit, so a failed save can be retried.
      const values = keys.map(key => settings[key] == null ? '-' :
        encode(new TextEncoder().encode(settings[key])));
      await send(['save', ...values, ...changes].join('\n'));
      committed = next;
    }
    return (mount, populate, done) => {
      (populate ? restore() : save()).then(() => done(null), done);
    };
  };
})
