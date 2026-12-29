// node --test native/score-test.mjs
// Uses the player's verified game data, real score worker and a silent audio
// device. No scores or rendered audio are saved.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {AudioContext} from 'node-web-audio-api'
import {readPackage} from './engine-package.mjs'
import {installWorkers} from './scene-worker.mjs'
import {createScorePlayer} from '../dist/first-person/score-player.js'
import {readScore} from '../dist/first-person/score-reader.js'

function gameFiles() {
  const dir = resolve(import.meta.dirname, '../dist/engine-3d')
  const data = readPackage(dir, process.env.U7_TEST_GAME_DIR)
  const js = readFileSync(resolve(dir, 'exult.js'), 'utf8')
  const {files} = JSON.parse(js.match(/loadPackage\((\{"files":.*?\})\);/)[1])
  return {readFile(name) {
    const {start, end} = files.find(file => file.filename === name)
    return data.subarray(start, end)
  }}
}

function checkAudio(buffer, name) {
  assert.ok(buffer, 'Unexpected recording fallback for ' + name)
  assert.equal(buffer.sampleRate, 48000, name)
  assert.equal(buffer.numberOfChannels, 2, name)
  // Inspect the native AudioBuffer in blocks to avoid duplicating long cues.
  const block = new Float32Array(16384)
  for (let channel = 0; channel < 2; channel++) {
    let peak = 0
    for (let start = 0; start < buffer.length; start += block.length) {
      buffer.copyFromChannel(block, channel, start)
      const n = Math.min(block.length, buffer.length - start)
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(block[i]))
    }
    assert.ok(peak > .001 && peak <= 1, name + ' invalid peak on channel ' + channel + ' (' + peak + ')')
  }
}

test('the native worker delivers 55 stereo scores and leaves seven recordings alone', async t => {
  let FS
  try {
    FS = gameFiles()
  } catch (error) {
    if (error.message.startsWith('Black Gate installation required')) return t.skip(error.message)
    throw error
  }
  const {tracks} = JSON.parse(FS.readFile('/music/manifest.json'))
  const recorded = new Set(['04bg.ogg','05bg.ogg','06bg.ogg','07bg.ogg','08bg.ogg','52bg.ogg','exult.ogg'])
  const bank = new URL('../dist/first-person/orchestra/players.bin', import.meta.url)
  const fetchBank = t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(String(url), bank.href)
    return new Response(await readFile(bank))
  })
  const previous = globalThis.Worker
  installWorkers()
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const ctx = new AudioContext({sinkId:{type:'none'}, sampleRate:48000})
  t.after(() => ctx.close())
  const player = createScorePlayer({FS})
  t.after(() => player.close())
  await player.prepare()
  await player.warmBattle()
  const rendered = new Set()
  for (const {file} of tracks) {
    const audio = await player.buffer(ctx, file, false)
    if (recorded.delete(file)) {
      assert.equal(audio, null, file)
      continue
    }
    checkAudio(audio, file)
    assert.equal(player.loopEnd(audio), readScore(FS, file).frames / 48000, file)
    rendered.add(file)
  }
  assert.equal(rendered.size, 55)
  assert.equal(recorded.size, 0)
  const repeat = await player.buffer(ctx, '11bg.ogg', true)
  checkAudio(repeat, 'looping combat')
  assert.equal(player.loopEnd(repeat), readScore(FS, '11bg.ogg').frames / 48000)
  // Replacement or dismissal while a job is queued must skip both the
  // render and AudioBuffer creation, including for a cached fanfare.
  const skipped = ['22bg.ogg','15bg.ogg'].map(name => player.buffer(ctx, name, false, () => false))
  assert.deepEqual(await Promise.all(skipped), [null, null])
  assert.equal(fetchBank.mock.callCount(), 1)
})
