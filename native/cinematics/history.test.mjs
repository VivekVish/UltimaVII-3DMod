import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCinematicHistory, sceneIds} from '../../dist/first-person/cinematics/cinematic-history.js'

test('all 18 independent IDs survive JSON', () => {
  assert.equal(new Set(sceneIds).size, 18)
  const run = createCinematicHistory()
  for (const id of sceneIds) {
    const shot = run.reserve(id)
    assert.ok(shot)
    assert.equal(shot.started(), true)
    assert.equal(run.reserve(id), null)
    assert.equal(shot.started(), false)
    assert.equal(shot.cancel(), false)
  }
  const reloaded = createCinematicHistory(JSON.parse(JSON.stringify(run.capture())).pose)
  for (const id of sceneIds) assert.equal(reloaded.reserve(id), null)
  assert.throws(() => run.reserve('bogus'), RangeError)
})

test('stale callbacks, repeated triggers and failed loading cannot mark a scene', () => {
  const run = createCinematicHistory()
  const first = run.reserve('ship')
  assert.equal(run.reserve('ship'), null)
  assert.equal(run.reserve('travel'), null)
  assert.equal(run.seen('ship'), false)
  assert.equal(first.cancel(), true)
  const old = run.reserve('ship')
  run.restore()
  const now = run.reserve('ship')
  assert.equal(old.started(), false)
  assert.equal(old.cancel(), false)
  assert.equal(now.started(), true)
  assert.equal(run.seen('ship'), true)
})

test('snapshots are immutable with respect to later triggers and loads', () => {
  const run = createCinematicHistory()
  const meta = {pose: {yaw: .43, pitch: -.19, deckView: false, thirdPerson: true}, shortcuts: [1, 5], image: 'img'}
  run.reserve('stables').started()
  const saved = run.capture(meta)
  run.reserve('gate').started()
  assert.deepEqual(saved.pose.cinematics.played, ['stables'])
  assert.equal(meta.pose.cinematics, undefined)
  run.restore(saved.pose)
  assert.equal(run.seen('gate'), false)
  assert.equal(run.seen('stables'), true)
  assert.notEqual(run.capture(meta).pose, saved.pose)
  assert.deepEqual(run.capture(meta), saved)
  saved.pose.cinematics.played.push('gate')
  assert.equal(run.seen('gate'), false)
  run.restore()
  assert.equal(run.seen('stables'), false)
})

test('legacy, malformed, unknown and duplicate records', () => {
  const run = createCinematicHistory()
  for (const cinematics of [null, {}, {version: 4, played: ['gate']}, {version: 1, played: 'gate'}]) {
    run.reserve('gate').started()
    run.restore({cinematics})
    assert.equal(run.seen('gate'), false)
  }
  run.restore({cinematics: {version: 1, played: [42, null, {}, 'gate', 'unknown', 'gate']}})
  assert.deepEqual(run.capture().pose.cinematics.played, ['gate'])
})
