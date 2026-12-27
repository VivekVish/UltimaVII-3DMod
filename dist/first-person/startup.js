// Run before the save helpers, WebAssembly loader and game module. None of
// those can report its own failure to load. The Windows player also keeps
// these milestones outside the renderer in case its event loop stops.
window.ultimaStartup = (() => {
  const $ = id => document.getElementById(id);
  const repair = document.currentScript.dataset.repair;
  const player = window.ultimaPlayer && window.chrome && window.chrome.webview;
  const report = ['Ultima VII 3D startup', new Date().toISOString()];
  let timer, stage, failed = false, finished = false;
  const pending = new Set(['game data', 'engine', 'interface']);
  // The default timing buffer is smaller than the game's module graph.
  performance.setResourceTimingBufferSize?.(1024);
  function record(kind, text) {
    // Keep the report local, brief and free of filesystem paths and query strings.
    const line = String(text).replace(/(?:https?|file):\/\/[^\s)]+/gi, url =>
      url.split(/[?#]/)[0].split('/').pop()).replace(/[a-z]:[\\/][^\r\n]+/gi, '[path]')
      .replace(/\s+/g, ' ').slice(0, 450);
    report.push(Math.round(performance.now()) + ' ms  ' + kind + '  ' + line);
    if (player) {
      try { player.postMessage('startup:' + kind + ' ' + line); } catch {}
    }
  }
  function showReport() {
    $('startupNotice').hidden = $('startupTools').hidden = false;
    $('startupPath').textContent = window.ultimaStartupLog
      ? 'For help, copy this report or send the log from ' + window.ultimaStartupLog
      : 'Include the startup report when asking for help.';
    $('copyStartup').textContent = 'Copy report';
    $('startupText').hidden = true;
  }
  $('copyStartup').onclick = async () => {
    const text = report.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('copyStartup').textContent = 'Report copied';
    } catch {
      const box = $('startupText');
      box.value = text;
      box.hidden = false;
      box.select();
      $('copyStartup').textContent = 'Press Ctrl+C to copy';
    }
  };
  function clear() {
    clearTimeout(timer);
    stage = '';
    $('startupSlow').hidden = $('startupNotice').hidden = true;
  }
  function step(text) {
    if (failed || finished) return;
    clear();
    stage = text;
    $('status').textContent = text + '…';
    record('step', text);
    // A slow disk, graphics driver or compiler may still finish. Leave the
    // loader running and dismiss this notice on the next sign of progress.
    timer = setTimeout(() => {
      record('info', 'No progress for 30 seconds while ' + text.toLowerCase());
      $('startupSlow').textContent = text + ' is taking longer than usual. You can keep waiting.';
      $('startupSlow').hidden = false;
      showReport();
    }, 30000);
  }
  function fail(message) {
    if (failed && !finished) return;
    failed = true;
    if (!finished) {
      record('error', (stage ? stage + ' — ' : '') + message);
      clear();
      showReport();
      $('loading').hidden = true;
    }
    $('startupNotice').hidden = $('failure').hidden = false;
    $('failure').textContent = message;
    $('start').disabled = true;
    document.exitPointerLock?.();
  }
  function scriptError(event) {
    if (!stage || failed) return;
    if (event.target instanceof HTMLScriptElement) {
      const name = event.target.src.split('/').pop();
      // The browser reports game.js when any import fails. Look for the
      // actual failed request, including status 0 on a WebView virtual host.
      const missing = performance.getEntriesByType('resource').find(entry =>
        (entry.responseStatus === 0 || entry.responseStatus >= 400) &&
        entry.name.startsWith(location.origin + '/first-person/') && entry.name.endsWith('.js'));
      const part = name === 'game.js'
        ? 'the game interface (' + (missing ? missing.name.split('/').pop() : 'game.js or one of its files') + ')'
        : name;
      fail('Could not load ' + part + '. ' + repair);
    } else if (event.message) {
      const source = (event.filename || '').split('/').pop();
      fail('Startup stopped while ' + stage.toLowerCase() + '. ' + event.message +
        (source ? ' (' + source + ' line ' + event.lineno + ')' : ''));
    }
  }
  function rejected(event) {
    if (!stage || failed) return;
    const problem = event.reason || 'Unknown error';
    // The generated preload awaits the data fetch without an abort handler.
    // Optional sounds, art and other background fetches are not prerequisites.
    if (/\.data\b|loading data file failed/i.test(String(problem))) {
      record('info', problem);
      fail('Could not read the game data (exult.data). Close the player and start it again.');
    } else if (/\.wasm\b|WebAssembly|exult\.js/.test(problem.stack || String(problem))) {
      fail('The game engine could not start. ' + problem);
    } else {
      record('info', 'Background task failed — ' + problem);
    }
  }
  // The browser can supply a driver-specific reason before Three.js throws
  // its generic context creation error. A retry may still succeed.
  function graphicsError(event) {
    if (!failed && event.statusMessage) record('info', 'WebGL 2 — ' + event.statusMessage);
  }
  $('world').addEventListener('webglcontextcreationerror', graphicsError);
  addEventListener('error', scriptError, true);
  addEventListener('unhandledrejection', rejected);
  record('info', navigator.userAgent + ' / ' + innerWidth + 'x' + innerHeight + ' @ ' + devicePixelRatio.toFixed(2));
  step('Loading game data, engine and interface');
  if (!window.WebAssembly) fail('WebAssembly is unavailable. Update the browser or Microsoft Edge WebView2 Runtime.');
  else if (!HTMLScriptElement.supports?.('importmap'))
    fail('The game interface needs a newer browser or Microsoft Edge WebView2 Runtime.');
  return {
    step, fail,
    get failed() { return failed; },
    info(text) { if (!failed && !finished) record('info', text); },
    loaded(part) {
      if (failed || finished || !pending.delete(part)) return;
      if (part === 'engine') pending.add('save storage');
      record('info', 'Loaded ' + part);
      const parts = [...pending].join(', ').replace(/, ([^,]+)$/, ' and $1');
      step(parts ? 'Loading ' + parts : 'Preparing the title screen');
    },
    ready() {
      if (failed) return;
      clear();
      record('ready', 'Title screen ready');
    },
    done(canvas) {
      if (failed) return;
      finished = true;
      clear();
      $('world').removeEventListener('webglcontextcreationerror', graphicsError);
      removeEventListener('error', scriptError, true);
      removeEventListener('unhandledrejection', rejected);
      record('done', 'First frame drawn at ' + canvas.width + 'x' + canvas.height);
    }
  };
})();
