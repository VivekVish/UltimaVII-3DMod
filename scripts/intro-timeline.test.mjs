import test from 'node:test'
import assert from 'node:assert/strict'
import {introTimeline, storyPose} from '../dist/first-person/intro-timeline.js'

const portrait = {duration:59.125}
const times = introTimeline(portrait)
const at = t => storyPose(t, times)
const near = (value, expected) => assert.ok(Math.abs(value - expected) < 1e-8, `${value} ≠ ${expected}`)

test('the opening fades in, holds the credit, then waits for the forest track', () => {
  assert.equal(at(0).chapter, 'presents')
  assert.equal(at(1.5).fade, 0)
  near(at(1.81).fade, .5)
  assert.equal(at(3).fade, 1)
  near(at(times.birds - .31).fade, .5)
  assert.equal(at(times.birds).chapter, 'forest')
  assert.equal(at(times.trees).fade, 0)
  assert.equal(at(times.trees + 1).fade, 1)
  near(times.guardian, 38.623)
  assert.equal(at(times.guardian - .001).chapter, 'forest')
  assert.equal(at(times.guardian).chapter, 'guardian')
})

test('the butterfly crosses the original waypoints and settles with its final wing poses', () => {
  const flight = seconds => at(times.flight + seconds).butterfly
  assert.equal(flight(-.1), null)
  assert.deepEqual(flight(0), [6,155,0])
  assert.deepEqual(flight(.069 * 32).slice(0,2), [93,110])
  assert.ok(flight(.01)[0] > 6 && flight(.01)[0] < 18)
  let landed = .069 * 95
  for (const [wing, hold] of [[3,167],[4,416],[3,250],[4,416],[3,416],[2,416],[1,416],[0,333]]) {
    assert.deepEqual(flight(landed), [265,25,wing])
    landed += hold / 1000
    assert.deepEqual(flight(landed - .001), [265,25,wing])
  }
  assert.deepEqual(at(times.guardian - .1).butterfly, [265,25,0])
})

test('the whole portrait plays, and its actual duration determines all later cues', () => {
  assert.equal(times.portrait, portrait)
  near(times.desk - times.guardian, portrait.duration)
  assert.equal(at(times.desk - .001).chapter, 'guardian')
  assert.equal(at(times.desk).chapter, 'desk')
  const longer = introTimeline({duration:portrait.duration + 3})
  assert.equal(longer.guardian, times.guardian)
  for (const cue of ['desk','slap','pan','down','gate','gateSound','part','run','duration']) {
    near(longer[cue] - times[cue], 3)
  }
})

test('the CRT pulls back, flickers through three strikes and recovers the title', () => {
  const {desk, hit, slap, amiss} = times
  assert.deepEqual(at(desk).rect, [88,22,166,112])
  assert.equal(at(desk + .2).monitor, 'dot')
  assert.equal(at(desk + .2).hand, -1)
  assert.deepEqual(at(hit).rect, [0,0,320,200])
  const step = i => at(hit + i * .06)
  for (const i of [0,10,20]) {
    assert.equal(step(i).hand, 3)
    assert.equal(step(i).monitor, 'black')
    assert.equal(step(i+2).monitor, 'title')
    assert.equal(step(i+8).hand, 0)
  }
  assert.equal(at(slap).monitor, 'static')
  assert.equal(step(14).hand, 2)
  assert.equal(step(16).hand, 1)
  assert.equal(step(18).monitor, 'static')
  assert.equal(step(23).monitor, 'black')
  assert.equal(step(24).monitor, 'title')
  assert.equal(step(27).monitor, 'black')
  assert.equal(step(28).monitor, 'title')
  assert.equal(at(amiss - .001).caption, 0)
  assert.equal(at(amiss).caption, 21)
})

test('the desk pans across to the map and down to the Orb with all four story cards', () => {
  const {desk, pan, down, orb, gate} = times
  near(gate - desk, 26.74)
  assert.equal(at(pan - .001).caption, 21)
  assert.equal(at(pan).caption, 0)
  near(at(pan + .055).rect[0], 1)
  assert.equal(at(pan + 4).caption, 0)
  assert.equal(at(pan + 4.2).caption, 22)
  assert.equal(at(down - .1).caption, 0)
  assert.deepEqual(at(down).rect, [194,0,320,200])
  assert.equal(at(down).caption, 23)
  assert.deepEqual(at(orb).rect, [194,50,320,200])
  assert.equal(at(orb).caption, 24)
  near(at(gate - 1.01).fade, .5)
})

test('the clearing starts on black, parts the trees, then rushes through the gate', () => {
  const {gate, gateSound, part, run, duration} = times
  assert.equal(at(gate).chapter, 'gate')
  assert.equal(at(gate).fade, 0)
  near(gateSound - gate, .62)
  near(part - gateSound, 4)
  assert.equal(at(gate + 1).opening, null)
  assert.equal(at(gate + 1).caption, 25)
  assert.equal(at(part).opening, 50)
  assert.equal(at(part + .4).caption, 0)
  assert.equal(at(part + .48).caption, 26)
  near(at(part + 6).opening, -100)
  assert.equal(at(part + 6).caption, 28)
  assert.equal(at(run - .001).caption, 28)
  assert.equal(at(run).opening, -170)
  assert.equal(at(run).caption, 0)
  assert.deepEqual(at(run).rect, [0,0,320,200])
  assert.deepEqual(at(duration - .3).rect, [151,81,5,4])
  assert.equal(at(duration).fade, 0)
})
