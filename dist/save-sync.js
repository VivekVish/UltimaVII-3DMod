// Each request is acknowledged only by a flush that starts after that request.
// Requests arriving during a flush share the next pass, never the current one.
function createSaveSyncQueue(flush) {
  let active = false;
  let pending = [];

  function pump() {
    if (active || pending.length === 0) return;
    active = true;
    const batch = pending;
    pending = [];

    function finish(error, failed) {
      active = false;
      for (const request of batch) {
        if (failed) request.reject(error);
        else request.resolve();
      }
      pump();
    }

    let operation;
    try { operation = flush(); }
    catch (error) { finish(error, true); return; }
    Promise.resolve(operation).then(() => finish(null, false), error => finish(error, true));
  }

  return function requestSaveSync() {
    return new Promise((resolve, reject) => {
      pending.push({ resolve, reject });
      pump();
    });
  };
}

// IDBFS's autoPersist hook also observes files being populated from IndexedDB.
// Ignore those reads, then send later write notifications through the same
// serialized queue as explicit saves. Defer a frame to batch native file closes.
function createAutomaticSaveSync(requestSync, onError, defer = callback => setTimeout(callback, 0)) {
  let populated = false, scheduled = false;
  return {
    populated() { populated = true; },
    modified() {
      if (!populated || scheduled) return;
      scheduled = true;
      defer(() => {
        scheduled = false;
        Promise.resolve().then(requestSync).catch(onError);
      });
    }
  };
}
