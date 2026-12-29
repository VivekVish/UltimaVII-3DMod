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
  let checking = false;
  let offered;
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
      status.textContent = 'Couldn’t start the updater. Try again or download the ZIP and extract it into a clean folder.';
      close.disabled = false;
      install.hidden = download.hidden = false;
    }
  };
  button.hidden = false;
  button.onclick = async () => {
    if (!dialog.open) dialog.showModal();
    if (checking || close.disabled) return;
    checking = true;
    offered = undefined;
    install.hidden = download.hidden = true;
    status.textContent = 'Checking for updates…';
    try {
      const request = window.ultimaUpdateRequest || fetch;
      const response = await request('https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/ref/heads/main', {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error();
      const latest = (await response.json()).object?.sha;
      if (!valid(latest)) throw new Error();
      if (latest === revision) {
        status.textContent = 'Your mod is up to date.';
      } else if (valid(revision) && typeof window.ultimaInstallUpdate === 'function') {
        offered = latest;
        status.textContent = 'An update is available. The game will close, download only changed files and restart. Your saves will carry over.';
        install.hidden = download.hidden = false;
      } else {
        status.textContent = valid(revision)
          ? 'An update is available. Close the game and extract the new ZIP into a clean folder. Your saves will carry over.'
          : 'Couldn’t identify this copy. You can download the latest mod and extract it into a clean folder.';
        download.hidden = false;
      }
    } catch {
      status.textContent = 'Couldn’t reach GitHub to check for updates. Check your connection and try again later.';
    } finally {
      checking = false;
    }
  };
})();
