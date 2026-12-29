(() => {
  const button = document.getElementById('checkUpdates');
  const dialog = document.getElementById('updates');
  const status = document.getElementById('updateStatus');
  const install = document.getElementById('installUpdate');
  const download = document.getElementById('downloadUpdate');
  const close = document.getElementById('closeUpdates');
  // Git fills in the revision when it creates the ZIP. The launcher also
  // supplies HEAD when playing directly from a checkout.
  const revision = window.ultimaCheckoutRevision || button.dataset.revision;
  const valid = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
  let checking;
  let offered;
  async function checkRevision() {
    const request = window.ultimaUpdateRequest || fetch;
    try {
      const response = await request('https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/ref/heads/main', {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
      });
      if (response.ok) return { latest: (await response.json())?.object?.sha };
      const wait = response.headers?.get('Retry-After') != null;
      if (response.status === 429 || response.headers?.get('X-RateLimit-Remaining') === '0' ||
          (response.status === 403 && wait)) {
        return { error: 'GitHub’s request limit was reached.', wait: true };
      }
      const retry = !wait && [408, 500, 502, 503, 504].includes(response.status);
      return { error: `GitHub update check failed (HTTP ${response.status}).`, wait, retry };
    } catch (error) {
      if (error.name === 'SyntaxError') return { error: 'Invalid version from GitHub.' };
      return { error: 'Couldn’t reach GitHub.', retry: ['TypeError', 'TimeoutError'].includes(error.name) };
    }
  }
  dialog.oncancel = event => {
    if (close.disabled) event.preventDefault();
  };
  install.onclick = async () => {
    if (!offered || !dialog.open || install.hidden) return;
    // Keep the player on the title screen until the desktop updater takes over.
    close.disabled = true;
    install.hidden = download.hidden = true;
    status.textContent = 'Starting the updater…';
    try {
      await window.ultimaInstallUpdate(offered);
    } catch {
      status.textContent = 'Couldn’t start the updater. Try again or close the game and run Update Ultima VII 3D Mod.exe.';
      close.disabled = false;
      install.hidden = download.hidden = false;
    }
  };
  button.hidden = false;
  button.onclick = async () => {
    if (close.disabled || (dialog.open && checking)) return;
    if (!dialog.open) dialog.showModal();
    // A reopened dialog owns a new check, even if the old one is still waiting.
    const current = () => dialog.open && checking === current;
    checking = current;
    offered = undefined;
    install.hidden = download.hidden = true;
    status.textContent = 'Checking for updates…';
    try {
      let result = await checkRevision();
      if (result.retry && current()) {
        status.textContent = 'Retrying the update check…';
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (!current()) return;
        result = await checkRevision();
      }
      if (!current()) return;
      const { latest, error, wait } = result;
      const standalone = valid(revision) && typeof window.ultimaInstallUpdate === 'function';
      if (!valid(latest)) {
        status.textContent = (error || 'Invalid version from GitHub.') + (standalone && !wait
          ? ' Try again later or close the game and run Update Ultima VII 3D Mod.exe.'
          : ' Try again later.');
      } else if (latest === revision) {
        status.textContent = 'Your mod is up to date.';
      } else if (standalone) {
        offered = latest;
        status.textContent = 'An update is available. The game will close, download only changed files and restart. Your saves will carry over.';
        install.hidden = download.hidden = false;
      } else {
        status.textContent = valid(revision)
          ? 'An update is available. Close the game and extract the new ZIP into a clean folder. Your saves will carry over.'
          : 'Couldn’t identify this copy. You can download the latest mod and extract it into a clean folder.';
        download.hidden = false;
      }
    } finally {
      if (checking === current) checking = undefined;
    }
  };
})();
