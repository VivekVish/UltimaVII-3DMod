// Run with node --test scripts/updates.test.mjs. No account or network required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const latest = 'a'.repeat(40);
const previous = 'b'.repeat(40);
function title(revision, checkout) {
  const checkUpdates = { hidden: true, dataset: { revision } };
  const updateStatus = {};
  const downloadUpdate = { hidden: true };
  const elements = { checkUpdates, updateStatus, downloadUpdate, updates: { showModal() {} } };
  const requests = [];
  runInNewContext(read('dist/first-person/updates.js'), {
    document: { getElementById: id => elements[id] },
    window: { ultimaCheckoutRevision: checkout }, AbortSignal,
    fetch(url, options) {
      return new Promise(resolve => requests.push({ url, options, resolve }));
    }
  });
  assert.equal(checkUpdates.hidden, false);
  assert.equal(requests.length, 0);
  return { check: checkUpdates.onclick, updateStatus, downloadUpdate, requests };
}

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
  for (const reply of [{ ok: false }, { ok: true, json: () => ({ object: { sha: 'invalid' } }) }]) {
    const retry = page.check();
    assert.ok(page.downloadUpdate.hidden);
    page.requests.at(-1).resolve(reply);
    await retry;
    assert.match(page.updateStatus.textContent, /try again/i);
    assert.ok(page.downloadUpdate.hidden);
  }
});
