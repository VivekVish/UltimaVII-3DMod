// Only the 3D volume is mounted. The desktop host shares it with DirectX.
var Module = (() => {
  const $ = id => document.getElementById(id);
  const root = '/first-person';
  const gains = new Map();
  if (window.AudioNode) {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination === this.context.destination) {
        if (!gains.has(destination)) {
          const gain = this.context.createGain();
          gain.gain.value = Number($('volume').value) / 100;
          gains.set(destination, gain);
          connect.call(gain, destination);
        }
        destination = gains.get(destination);
      }
      return connect.call(this, destination, ...args);
    };
    $('volume').oninput = () => {
      for (const gain of gains.values()) gain.gain.value = Number($('volume').value) / 100;
    };
  }
  const startup = window.ultimaStartup;
  const fail = startup.fail;
  const flush = createSaveSyncQueue(() => new Promise((resolve, reject) =>
    Module.FS.syncfs(false, error => error ? reject(error) : resolve())));
  const automatic = createAutomaticSaveSync(flush, () => fail('Could not write the 3D save. Keep the player open and check available disk space.'));
  let owned = false;
  function mount() {
    startup.info('Opening save storage');
    const fs = Module.FS;
    fs.mkdir(root);
    const queue = IDBFS.queuePersist;
    IDBFS.queuePersist = volume => volume.mountpoint === root ? automatic.modified() : queue(volume);
    // Keep IDBFS's file-change notifications and the serialized flush queue.
    // In the desktop player, only the backing store changes. Ordinary browser
    // tabs continue to sync with their existing origin's IndexedDB.
    if (window.ultimaSharedSaves && typeof window.ultimaCampaign !== 'function')
      return fail('Could not initialize shared saves. Close the player and reopen it from the launcher.');
    const volume = window.ultimaCampaign
      ? {...IDBFS, syncfs:window.ultimaCampaign(fs)} : IDBFS;
    fs.mount(volume, {autoPersist: true}, root);
    fs.syncfs(true, error => {
      if (error) {
        startup.info('Save storage error — ' + (error.name || error.message || 'unknown'));
        if (window.ultimaCampaign) return fail('Cannot open the shared campaign. ' + error.message);
        return fail('Cannot open the 3D save data. Check the player profile and restart the game.');
      }
      fs.mkdirTree(root + '/blackgate/gamedat');
      owned = true;
      automatic.populated();
      startup.loaded('save storage');
      removeRunDependency('3d-storage');
    });
  }
  return {
    canvas: $('canvas'), noInitialRun: true, locateFile: path => path === 'exult.data'
      ? 'https://data.u7mod.invalid/exult.data' // Responded to in memory by the Windows player.
      : 'engine-3d/' + path,
    print: (...args) => console.debug('[Exult]', ...args),
    printErr: (...args) => console.debug('[Exult]', ...args),
    fail, flush, fpAnswers: [], fpLine() {}, fpWaiting() {}, fpBark() {},
    setStatus(text) {
      if (text === 'Downloading data...') startup.info('Reading the game data package');
      const amount = text.match(/\(([\d.]+)\/(\d+)\)/);
      if (amount) {
        $('progress').value = Number(amount[1]) / Number(amount[2]);
        if ($('progress').value === 1) startup.loaded('game data');
      }
    },
    preRun: [() => {
      startup.loaded('engine');
      addRunDependency('3d-storage');
      if (!navigator.locks) return mount();
      navigator.locks.request('u7-first-person-saves', {ifAvailable: true}, lock => {
        if (!lock) return fail('The 3D game is already open. Close the other window and restart the game to protect your saves.');
        mount();
        return new Promise(() => {});
      }).catch(error => fail('Could not open save storage. ' + error.message));
    }],
    onRuntimeInitialized() {
      if (!owned) return;
      startup.info('Engine initialized');
      const fs = Module.FS;
      const config = root + '/exult.cfg';
      if (!fs.analyzePath(config).exists) {
        const original = fs.readFile('/default.cfg', {encoding:'utf8'});
        fs.writeFile(config, original.replaceAll('/persist/', root + '/'));
      }
      Module.resume = fs.analyzePath(root + '/blackgate/gamedat/identity').exists;
      Module.play = () => {
        Module.canvas.focus({preventScroll:true});
        try { Module.callMain(['-c', config, '--game', 'blackgate', '--nomenu']); }
        catch (error) { if (error !== 'unwind') fail(String(error)); }
      };
      Module.onViewReady?.();
    },
    onAbort(reason) { fail('Engine stopped. ' + reason); },
    onGameExit() {
      Module.u7Exited = true;
      flush().then(() => location.reload(), () => fail('The game closed, but the save could not be written.'));
    }
  };
})();
