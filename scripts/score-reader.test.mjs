// node --test scripts/score-reader.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {readPackage} from '../native/engine-package.mjs'
import {readScore} from '../dist/first-person/score-reader.js'

// Tiny synthetic events exercise the formats without embedding a game score.
const bytes = (...parts) => Buffer.concat(parts.map(p => Buffer.from(p)))
function chunk(tag, ...parts) {
  const body = bytes(...parts), size = Buffer.alloc(4)
  size.writeUInt32BE(body.length)
  return bytes(tag, size, body)
}

function scoreFile(ppqn, ...tracks) {
  const header = chunk('MThd', [0, 1, 0, tracks.length, ppqn >> 8, ppqn & 255])
  const file = bytes(header, ...tracks.map(track => chunk('MTrk', track)))
  const table = Buffer.alloc(128 + 10 * 8)
  table.writeUInt32LE(10, 84)
  table.writeUInt32LE(table.length, 128 + 9 * 8)
  table.writeUInt32LE(file.length, 132 + 9 * 8)
  return {readFile:() => bytes(table, file)}
}

test('merge tempo changes, overlapping retriggers, running status and pedal releases', () => {
  const fs = scoreFile(120,
    [120, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 0xff, 0x2f, 0],
    [0, 0xc2, 6, 0, 0x92, 60, 80, 60, 60, 90, 60, 60, 0,
     0, 0xb2, 64, 127, 60, 0x82, 60, 40, 60, 0xb2, 64, 0, 0, 0xff, 0x2f, 0])
  const {notes, frames, controls} = readScore(fs, '09bg.ogg')
  assert.deepEqual(notes, [
    {t:0, c:2, n:60, v:80, prog:6, bank:0, off:24000, end:24000},
    {t:12000, c:2, n:60, v:90, prog:6, bank:0, off:48000, end:72000}
  ])
  assert.deepEqual(controls[2][64], [[24000, 127], [72000, 0]])
  assert.equal(frames, 72000)
})

test('round absolute times to even frames and retain in-note channel controls', () => {
  const fs = scoreFile(128, [
    0, 0xb0, 7, 77, 0, 10, 3, 0, 1, 5, 0, 11, 111, 0, 64, 127,
    0, 0x90, 60, 100, 1, 0xe0, 0, 0, 1, 0, 64, 1, 127, 127,
    1, 0x80, 60, 0, 0, 0xc0, 8, 0, 0x90, 60, 99, 4, 60, 0, 4, 0xff, 0x2f, 0
  ])
  const {notes, controls, frames} = readScore(fs, '09bg.ogg')
  assert.deepEqual(controls[0].bend, [[188, -8192], [375, 0], [562, 8191]])
  assert.deepEqual(controls[0][1], [[0, 5]])
  assert.deepEqual(controls[0][7], [[0, 77]])
  assert.deepEqual(controls[0][10], [[0, 3]])
  assert.deepEqual(controls[0][11], [[0, 111]])
  assert.deepEqual(notes.map(q => [q.prog, q.off, q.end]), [[0, 750, frames], [8, 1500, frames]])
  assert.equal(frames, 2250)
})

test('the ending uses Roland sequences 1 and 2, 120 Hz delays and VLQ durations', () => {
  const cue = bank => chunk('FORM', 'XMID', chunk('TIMB', [0]), [0],
    chunk('EVNT', [0xb1, 114, bank, 0xc1, 2, 127, 3, 0x91, 60, 70, 0x81, 2, 0xff, 0x2f, 0]))
  const fs = {readFile:() => bytes(chunk('FORM', 'XDIR'), chunk('CAT ', 'XMID',
    cue(0), cue(1), cue(2), cue(3), cue(4)))}
  for (const index of [1, 2]) {
    const {notes, frames} = readScore(fs, 'end0' + index + 'bg.ogg')
    assert.deepEqual(notes, [{t:52000, off:104000, end:104000, c:1, n:60, v:70, prog:2, bank:index}])
    assert.equal(frames, 104000)
  }
})

test('unavailable and nonmusical entries fall back to recordings', () => {
  let reads = 0
  const fs = {readFile(){ ++reads; return new Uint8Array() }}
  for (const name of ['04bg.ogg','08bg.ogg','49bg.ogg','50bg.ogg','51bg.ogg','52bg.ogg',
    '60bg.ogg','99bg.ogg','exult.ogg','../22bg.ogg','end03bg.ogg','endcr03.ogg']) {
    assert.equal(readScore(fs, name), null)
  }
  assert.equal(reads, 0)
  assert.equal(readScore(fs, '09bg.ogg'), null)
  assert.equal(readScore(scoreFile(120, [0, 0xff, 0x2f, 0]), '09bg.ogg'), null)
  assert.equal(readScore(scoreFile(120, [0, 0x90, 60, 90, 0x80]), '09bg.ogg'), null)
})

test('all musical recordings resolve to complete scores in a verified installation', t => {
  const dir = resolve(import.meta.dirname, '../dist/engine-3d')
  let data
  try {
    data = readPackage(dir, process.env.U7_TEST_GAME_DIR)
  } catch (error) {
    if (error.message.startsWith('Black Gate installation required')) return t.skip(error.message)
    throw error
  }
  const js = readFileSync(resolve(dir, 'exult.js'), 'utf8')
  const {files} = JSON.parse(js.match(/loadPackage\((\{"files":.*?\})\);/)[1])
  const fs = {readFile(name) {
    const {start, end} = files.find(f => f.filename === name)
    return data.subarray(start, end)
  }}
  const {tracks} = JSON.parse(fs.readFile('/music/manifest.json'))
  const fallback = new Set(['04bg.ogg','05bg.ogg','06bg.ogg','07bg.ogg','08bg.ogg','52bg.ogg','exult.ogg'])
  let parsed = 0, count = 0, sustained = 0, bends = 0, banked = 0
  for (const {file} of tracks) {
    const score = readScore(fs, file)
    if (fallback.has(file)) {
      assert.equal(score, null, file)
      continue
    }
    assert.ok(score, file)
    const {notes, frames, controls} = score
    assert.equal(controls.length, 16)
    assert.ok(notes.length && Number.isSafeInteger(frames) && frames > 0, file)
    assert.ok(notes.every(({t, off, end, c, prog}, i) =>
      [t, off, end].every(Number.isSafeInteger) && t >= (notes[i-1]?.t ?? 0) &&
      t < off && off <= end && end <= frames && (c === 9 ? prog === -1 : prog >= 0 && prog < 128)), file)
    for (const channel of controls) {
      bends += channel.bend.length
      for (const lane of Object.values(channel)) {
        assert.ok(lane.every(([t], i) =>
          Number.isSafeInteger(t) && t >= (lane[i-1]?.[0] ?? 0) && t <= frames), file)
      }
    }
    if (file === '21bg.ogg') assert.equal(frames, Math.max(...notes.map(q => q.end)))
    parsed++
    count += notes.length
    sustained += notes.filter(q => q.end > q.off).length
    banked += notes.filter(q => q.bank === 1).length
  }
  assert.deepEqual({parsed, count, sustained, bends, banked},
    {parsed:55, count:27154, sustained:611, bends:5209, banked:68})
})
