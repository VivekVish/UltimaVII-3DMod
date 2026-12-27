import {readPortrait, readPerformance, poseAt} from './intro-data.js'
import {decodeIntroSpeech} from './intro-speech.js'
import {mixIntroAudio} from './intro-mix.js'
import {createRenderer} from './intro-render.js'

// Keep the three attempts, the stare before the first word, and the CRT
// shutdown. Tighten the gaps between impacts for the standalone sequence.
export function introTiming(voiceDuration) {
  const speech = 8.6, retreat = speech + voiceDuration + .6
  return {first:1.3, second:3.05, rise:5.05, speech, retreat,
    staticOut:retreat + 1.35, cut:retreat + 1.78, duration:retreat + 2.9}
}

const clamp = x => Math.max(0, Math.min(1, x))
function smooth(x) {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}

export function introPose(t, times, track, art) {
  const {first, second, rise, speech, retreat, staticOut, cut} = times
  const elapsed = t - speech
  const wave = Math.min(t - rise, retreat + 1.05 - t)
  const firstPhase = clamp((t - first) / 1.36)
  const secondPhase = clamp((t - second) / 1.52)
  let layer = 21 + 15 * clamp(wave / 1.05)
  if (t < second) layer = 2 + 8 * Math.abs(2 * firstPhase - 1)
  else if (t < rise) layer = 11 + 9 * (1 - Math.abs(2 * secondPhase - 1))
  const face = smooth(wave / 1.12)
  const emerge = Math.max(face, .63 * Math.sin(Math.PI * firstPhase), .74 * Math.sin(Math.PI * secondPhase))
  const snow = t < .38 || (t >= .56 && t < .78) || (t >= .96 && t < 1.06) || (t >= staticOut && t < cut)
  const eyes = poseAt(track.eyes, art.eyes, elapsed, .105)
  const mouth = poseAt(track.mouths, art.mouths, elapsed + .035, .082)
  // Let the skull follow a stressed word, while only the jaw has to
  // respond to every phoneme. A symmetric window also works when seeking.
  let emphasis = 0
  for (let k = -5; k <= 5; ++k) {
    const shape = poseAt(track.mouths, art.mouths, elapsed + .055 * k, .082)
    emphasis += shape[1] * (6 - Math.abs(k)) / 36
  }
  const zoom = .9 + .10 * face + .041 * smooth(elapsed / 42) + .047 * smooth((elapsed - 41.5) / 4)
  return {eyes, mouth, layer, emerge, zoom, snow, off:t - cut, face, emphasis}
}

export function createIntroScene(canvas, readFile) {
  const art = readPortrait(readFile('endshape.flx'), readFile('intropal.dat'))
  const track = readPerformance(readFile('mainshp.flx'))
  const voice = decodeIntroSpeech(readFile('introsnd.dat'))
  const times = introTiming(voice.duration)
  const audio = mixIntroAudio(readFile('exult_bg.flx'), voice, times)
  const renderer = createRenderer(canvas, art)
  return {
    duration: times.duration,
    audio,
    caption: t => track.caption(t - times.speech),
    draw(t) { renderer.draw(t, introPose(t, times, track, art)) },
    dispose: renderer.dispose
  }
}
