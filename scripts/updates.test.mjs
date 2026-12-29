// Run with node --test scripts/updates.test.mjs. No account or network required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const latest = 'a'.repeat(40);
const previous = 'b'.repeat(40);
const tick = () => new Promise(resolve => setImmediate(resolve));
function title(revision, checkout, ultimaInstallUpdate) {
  const checkUpdates = { hidden: true, dataset: { revision } };
  const updateStatus = {};
  const installUpdate = { hidden: true };
  const downloadUpdate = { hidden: true };
  const closeUpdates = { disabled: false };
  const updates = { showModal() { this.open = true; } };
  const elements = { checkUpdates, updateStatus, installUpdate, downloadUpdate, closeUpdates, updates };
  const requests = [];
  const delays = [];
  runInNewContext(read('dist/first-person/updates.js'), {
    document: { getElementById: id => elements[id] },
    window: { ultimaCheckoutRevision: checkout, ultimaInstallUpdate }, AbortSignal,
    setTimeout(resolve, ms) { delays.push({ resolve, ms }); },
    fetch(url, options) {
      return new Promise((resolve, reject) => requests.push({ url, options, resolve, reject }));
    }
  });
  assert.equal(checkUpdates.hidden, false);
  assert.equal(requests.length, 0);
  return { check: checkUpdates.onclick, ...elements, requests, delays };
}

test('a temporary failure gets one delayed retry with a fresh timeout and no automatic install', async () => {
  for (const failure of [new TypeError('offline'), new DOMException('timeout', 'TimeoutError'), 408, 500, 502, 503, 504]) {
    const page = title(previous, undefined, assert.fail);
    const checking = page.check();
    const first = page.requests[0];
    if (typeof failure === 'number') first.resolve(new Response(null, { status: failure }));
    else first.reject(failure);
    await tick();
    await page.check();
    assert.equal(page.requests.length, 1);
    assert.equal(page.delays.length, 1);
    assert.equal(page.delays[0].ms, 1000);
    page.delays[0].resolve();
    await tick();
    const second = page.requests[1];
    assert.equal(second.url, first.url);
    assert.notEqual(second.options.signal, first.options.signal);
    second.resolve(Response.json({ object: { sha: latest } }));
    await checking;
    assert.equal(page.installUpdate.hidden, false);
  }
});

test('repeated failure suggests the standalone updater only when available', async () => {
  for (const install of [undefined, assert.fail]) {
    const page = title(previous, undefined, install);
    const checking = page.check();
    page.requests[0].reject(new TypeError('offline'));
    await tick();
    page.delays[0].resolve();
    await tick();
    page.requests[1].resolve(new Response(null, { status: 502 }));
    await checking;
    assert.equal(page.delays.length, 1);
    assert.match(page.updateStatus.textContent, /HTTP 502/);
    assert.equal(page.updateStatus.textContent.includes('Update Ultima VII 3D Mod.exe'), !!install);
    assert.ok(page.installUpdate.hidden && page.downloadUpdate.hidden);
  }
});

test('rate limits, Retry-After, permanent failures and invalid versions are never retried', async () => {
  for (const [reply, expected] of [
    [new Response(null, { status: 429 }), /request limit/],
    [new Response(null, { status: 403, headers: { 'X-RateLimit-Remaining': '0' } }), /request limit/],
    [new Response(null, { status: 503, headers: { 'Retry-After': '60' } }), /HTTP 503/],
    [new Response(null, { status: 404 }), /HTTP 404/],
    [new Response('not json'), /Invalid version/],
    [Response.json({ object: { sha: 'invalid' } }), /Invalid version/]
  ]) {
    const page = title(previous, undefined, assert.fail);
    const checking = page.check();
    page.requests[0].resolve(reply);
    await checking;
    assert.equal(page.delays.length, 0);
    assert.match(page.updateStatus.textContent, expected);
    if ([429, 403, 503].includes(reply.status)) assert.doesNotMatch(page.updateStatus.textContent, /\.exe/);
    assert.ok(page.installUpdate.hidden && page.downloadUpdate.hidden);
  }
});

test('closing the dialog cancels the retry even if another check starts before the delay ends', async () => {
  const page = title(previous, undefined, assert.fail);
  const first = page.check();
  page.requests[0].reject(new TypeError('offline'));
  await tick();
  page.updates.open = false;
  const second = page.check();
  page.delays[0].resolve();
  await first;
  assert.equal(page.requests.length, 2);
  page.requests[1].resolve(Response.json({ object: { sha: previous } }));
  await second;
  assert.match(page.updateStatus.textContent, /up to date/);
});

test('the ZIP stamp and the player checkout both identify the current mod', async () => {
  assert.match(read('.gitattributes'), /^dist\/3d\.html export-subst$/m);
  assert.match(read('dist/3d.html'), /data-revision="(?:\$Format:%H\$|[a-f0-9]{40})"/);
  for (const page of [title(latest), title('$Format:%H$', latest)]) {
    const checking = page.check();
    const { url, options, resolve } = page.requests[0];
    assert.equal(url, 'https://api.github.com/repos/VivekVish/UltimaVII-3DMod/git/ref/heads/main');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    resolve({ ok: true, json: () => ({ object: { sha: latest } }) });
    await checking;
    assert.match(page.updateStatus.textContent, /up to date/);
    assert.ok(page.downloadUpdate.hidden);
    assert.ok(page.installUpdate.hidden);
  }
});

test('a check in progress is reused, and failure never leaves a stale download offer', async () => {
  const page = title(previous);
  const checking = page.check();
  await page.check();
  assert.equal(page.requests.length, 1);
  page.requests[0].resolve({ ok: true, json: () => ({ object: { sha: latest } }) });
  await checking;
  assert.match(page.updateStatus.textContent, /update is available/);
  assert.equal(page.downloadUpdate.hidden, false);
  assert.ok(page.installUpdate.hidden);
  for (const reply of [{ ok: false }, { ok: true, json: () => ({ object: { sha: 'invalid' } }) }]) {
    const retry = page.check();
    assert.ok(page.downloadUpdate.hidden);
    page.requests.at(-1).resolve(reply);
    await retry;
    assert.match(page.updateStatus.textContent, /try again/i);
    assert.ok(page.downloadUpdate.hidden);
  }
});

test('only a checked, different revision in a known installation can be installed', async () => {
  for (const [current, remote] of [['$Format:%H$', latest], [latest, latest], [previous, 'invalid']]) {
    const page = title(current, undefined, assert.fail);
    const checking = page.check();
    page.requests[0].resolve({ ok: true, json: () => ({ object: { sha: remote } }) });
    await checking;
    assert.ok(page.installUpdate.hidden);
    assert.equal(page.downloadUpdate.hidden, current !== '$Format:%H$');
  }
});

test('only an explicit click starts the updater, once, with the exact checked revision', async () => {
  const installs = [];
  const page = title(previous, undefined, sha => new Promise((resolve, reject) => installs.push({ sha, resolve, reject })));
  const checking = page.check();
  page.requests[0].resolve({ ok: true, json: () => ({ object: { sha: latest } }) });
  await checking;
  assert.equal(page.installUpdate.hidden, false);
  assert.equal(page.downloadUpdate.hidden, false);
  assert.match(page.updateStatus.textContent, /changed files/);
  page.updates.open = false;
  await page.installUpdate.onclick();
  assert.equal(installs.length, 0);
  page.updates.open = true;
  const pending = page.installUpdate.onclick();
  assert.ok(page.closeUpdates.disabled);
  assert.ok(page.downloadUpdate.hidden);
  await page.installUpdate.onclick();
  await page.check();
  assert.equal(page.requests.length, 1);
  assert.equal(installs.length, 1);
  assert.equal(installs[0].sha, latest);
  installs[0].reject(Error('Cannot start updater'));
  await pending;
  assert.match(page.updateStatus.textContent, /try again/i);
  assert.equal(page.closeUpdates.disabled, false);
  assert.equal(page.installUpdate.hidden, false);
  assert.equal(page.downloadUpdate.hidden, false);
  const retry = page.installUpdate.onclick();
  assert.equal(installs[1].sha, latest);
  installs[1].resolve();
  await retry;
  assert.ok(page.installUpdate.hidden);
});

test('a stale update offer is cleared before a recheck, even if GitHub is offline', async () => {
  let calls = 0;
  const page = title(previous, undefined, () => calls++);
  const checking = page.check();
  page.requests[0].resolve({ ok: true, json: () => ({ object: { sha: latest } }) });
  await checking;
  assert.equal(page.installUpdate.hidden, false);
  const retry = page.check();
  assert.ok(page.installUpdate.hidden);
  page.requests[1].resolve({ ok: false });
  await retry;
  await page.installUpdate.onclick();
  assert.equal(calls, 0);
});
