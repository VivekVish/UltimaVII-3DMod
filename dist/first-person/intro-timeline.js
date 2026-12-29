// Black Gate's five scenes, following engine/exult/gamemgr/bggame.cc.
// All cues use the player's clock in seconds. The existing portrait keeps
// its own clock so its speech, facial poses and CRT shutdown stay together.
const fadeTime = .62
const frame = [0, 0, 320, 200]
const clamp = x => Math.max(0, Math.min(1, x))

export function introTimeline(portrait) {
  const birds = 1.5 + 2 * fadeTime + 2
  const trees = birds + 4.5
  const flight = trees + fadeTime + 11.1
  // The forest and the clearing wait for their respective recordings.
  const guardian = birds + 33.883
  const desk = guardian + portrait.duration
  const hit = desk + .4
  const slap = hit + 3 * .06
  const amiss = hit + 28 * .06 + 1.3
  const pan = amiss + 3
  const down = pan + 98 * .11 + 1.5
  const orb = down + 26 * .11
  const gate = orb + 3.2 + 2.02
  const gateSound = gate + fadeTime
  const part = gateSound + 4
  const run = Math.max(part + 111 * .08, desk + 33.728)
  const duration = run + .8 + fadeTime
  return {birds, trees, flight, guardian, portrait, desk, hit, slap, amiss, pan, down,
    orb, gate, gateSound, part, run, duration}
}

// scene_butterfly uses three 23 ms frames between each pair of positions.
const flightX = [
    6, 18, 30, 41, 52, 62, 70, 78, 86, 95,104,113,
  122,132,139,146,151,155,157,158,157,155,151,146,
  139,132,124,116,108,102, 96, 93, 93, 93, 95, 99,
  109,111,118,125,132,140,148,157,164,171,178,184,
  190,196,203,211,219,228,237,246,254,259,262,264,
  265,265,263,260,256,251,245,239,232,226,219,212,
  208,206,206,209,212,216,220,224,227,234,231,232,
  233,233,233,233,234,236,239,243,247,250,258,265
]
const flightY = [
  155,153,151,150,149,148,148,148,148,149,150,150,
  150,149,147,142,137,131,125,118,110,103, 98, 94,
   92, 91, 91, 91, 92, 95, 99,104,110,117,123,127,
  131,134,135,135,135,135,135,134,132,129,127,123,
  119,115,112,109,104,102,101,102,109,109,114,119,
  125,131,138,144,149,152,156,158,159,159,158,155,
  150,144,137,130,124,118,112,105, 99, 93, 86, 80,
   73, 66, 59, 53, 47, 42, 38, 35, 32, 29, 26, 25
]
const settling = [[3,167],[4,416],[3,250],[4,416],[3,416],[2,416],[1,416],[0,333]]

function butterflyAt(seconds) {
  if (seconds < 0) return null
  const ms = Math.round(seconds * 1000)
  const i = Math.floor(ms / 69), last = flightX.length - 1
  if (i >= last) {
    let remaining = ms - last * 69
    for (const [pose, hold] of settling) {
      if (remaining < hold) return [flightX[last], flightY[last], pose]
      remaining -= hold
    }
    return [flightX[last], flightY[last], 0]
  }
  // Interpolate through every waypoint. Gliding for one frame in five
  // keeps the wing beat reproducible on rewind and when frames are dropped.
  const u = ms / 69 - i
  const at = points => points[i] + u * (points[i+1] - points[i])
  const tick = Math.floor(ms / 23)
  const wing = (tick - Math.floor(tick / 5)) % 6
  return [at(flightX), at(flightY), 3 - Math.abs(3 - wing)]
}

// Hand_Handler at 60 ms per step, expanded so a seek can land on any
// strike, recoil or single-frame title flash without replaying prior steps.
const hand =   '3333221100' + '3333221100' + '333221100'
const screen = 'BBTSSSSSSB' + 'BSTSSSSSSB' + 'BSTBTBTBT'
const monitor = {B:'black', T:'title', S:'static'}

function deskPose(t, times) {
  const {hit, amiss, pan, down, orb, gate} = times
  const pose = {chapter:'desk', fade:clamp((gate - t) / 2.02), rect:frame,
    caption:0, hand:-1, monitor:'title'}
  if (t < hit) {
    const u = 1 - clamp((t - times.desk) / .4)
    pose.rect = [88*u, 22*u, 320 - 154*u, 200 - 88*u]
    pose.monitor = 'dot'
  } else if (t < pan) {
    const step = Math.min(hand.length - 1, Math.floor((t - hit) / .06 + 1e-7))
    pose.hand = Number(hand[step])
    pose.monitor = monitor[screen[step]]
    if (t >= amiss) pose.caption = 21
  } else {
    // Continuous travel between the original two-pixel camera steps.
    const x = 194 * clamp((t - pan) / (97 * .11))
    const y = 50 * clamp((t - down) / (25 * .11))
    pose.rect = [x, y, 320, 200]
    if (t >= orb) pose.caption = 24
    else if (t >= down) pose.caption = 23
    else if (t >= pan + 38 * .11 && t < pan + 97 * .11) pose.caption = 22
  }
  return pose
}

// The numbered story captions are painted shapes in the installed game.
// They remain visible independently of the Guardian's subtitle toggle.
export function storyPose(t, times) {
  const {birds, trees, flight, guardian, desk, gate, part, run, duration} = times
  if (t < birds) return {chapter:'presents', rect:frame, caption:0,
    fade:clamp(Math.min(t - 1.5, birds - t) / fadeTime)}
  if (t < guardian) return {chapter:'forest', rect:frame, caption:0,
    fade:clamp((t - trees) / fadeTime), butterfly:butterflyAt(t - flight)}
  if (t < desk) return {chapter:'guardian', rect:frame, caption:0, fade:1}
  if (t < gate) return deskPose(t, times)

  const fade = clamp(Math.min(t - gate, duration - t) / fadeTime)
  if (t < part) return {chapter:'gate', fade, rect:frame, caption:25, opening:null}
  const opening = 50 - 220 * clamp((t - part) / (110 * .08))
  const caption = t >= run ? 0 : t >= part + 75 * .08 ? 28 : t >= part + 6 * .08 ? 26 : 0
  const u = clamp((t - run) / .8)
  return {chapter:'gate', fade, opening, caption,
    rect:[151*u, 81*u, 320 - 315*u, 200 - 196*u]}
}
