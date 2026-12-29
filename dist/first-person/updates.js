(() => {
  const button = document.getElementById('checkUpdates');
  const dialog = document.getElementById('updates');
  const status = document.getElementById('updateStatus');
  const download = document.getElementById('downloadUpdate');
  // Git fills in the revision when it creates the ZIP. The launcher also
  // supplies HEAD when playing directly from a checkout.
  const revision = window.ultimaCheckoutRevision || button.dataset.revision;
  const valid = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
  let checking = false;
  button.hidden = false;
  button.onclick = async () => {
    dialog.showModal();
    if (checking) return;
    checking = true;
    download.hidden = true;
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
