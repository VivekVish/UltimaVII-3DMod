import {flexEntry} from './intro-data.js'

// Read only the selected cue from the verified installation's virtual FS.
// Match the Black Gate recording names in Exult's Midi.cc. Leave weather,
// dungeon ambience, the Exult theme and unused slots to the existing player.
export function readScore(fs, name) {
  if (typeof name !== 'string') return null
  const main = /^(\d\d)bg\.ogg$/.exec(name)
  const credits = /^endcr0([12])\.ogg$/.exec(name)
  const ending = /^end0([12])bg\.ogg$/.exec(name)
  const read = file => fs.readFile('/blackgate/static/' + file)
  try {
    if (ending) {
      const track = endingTrack(read('endscore.xmi'), Number(ending[1]))
      return decodeEvents(events(track, true), 0)
    }
    if (!main && !credits) return null
    const id = credits ? 3 + Number(credits[1]) : Number(main[1])
    const intro = credits !== null || id <= 3
    if (!intro && !(id >= 9 && id <= 48 || id >= 53 && id <= 59)) return null
    const bytes = flexEntry(read(intro ? 'intrordm.dat' : 'mt32mus.dat'), id)
    const score = midi(bytes)
    // A lone patch change in BG21 occurs minutes after all sound ends.
    if (score && id === 21) score.frames = score.notes.reduce((t, q) => Math.max(t, q.end), 0)
    return score
  } catch {
    // The recording remains playable if the source is missing or damaged.
    return null
  }
}

class Reader extends DataView {
  pos = 0
  byte() { return this.getUint8(this.pos++) }
  vlq() {
    let n = 0
    for (let i = 0; i < 4; ++i) {
      const b = this.byte()
      n = n * 128 + (b & 127)
      if (b < 128) return n
    }
    throw new Error('Invalid MIDI length')
  }
  take(length) {
    if (this.pos + length > this.byteLength) throw new Error('Truncated MIDI chunk')
    const part = new Reader(this.buffer, this.byteOffset + this.pos, length)
    this.pos += length
    return part
  }
  tag() { return String.fromCharCode(this.byte(), this.byte(), this.byte(), this.byte()) }
  chunk(expected) {
    const tag = this.tag()
    if (expected && tag !== expected) throw new Error('Missing ' + expected)
    const size = this.getUint32(this.pos)
    this.pos += 4
    const part = this.take(size)
    part.name = tag
    return part
  }
}

function midi(bytes) {
  const file = new Reader(bytes.buffer, bytes.byteOffset, bytes.length)
  const header = file.chunk('MThd')
  const count = header.getUint16(2), ppqn = header.getUint16(4)
  if (header.getUint16(0) > 1 || !ppqn || ppqn >= 0x8000) return null
  const all = []
  for (let i = 0; i < count; ++i) {
    for (const event of events(file.chunk('MTrk'), false)) all.push(event)
  }
  // Stable order within a tick matters for patch changes and retriggers.
  return decodeEvents(all.sort((a, b) => a.tick - b.tick), ppqn)
}

// ENDSCORE is an IFF XMIDI collection. Sequence zero is setup, 1 and 2
// are the Roland cues used by the film, 3 and 4 are the FM alternates.
function endingTrack(bytes, index) {
  const file = new Reader(bytes.buffer, bytes.byteOffset, bytes.length)
  file.chunk('FORM')
  const cat = file.chunk('CAT ')
  if (cat.tag() !== 'XMID') throw new Error('Invalid ending score')
  for (let i = 0; i <= index; ++i) {
    const form = cat.chunk('FORM')
    if (form.tag() !== 'XMID') throw new Error('Invalid ending cue')
    if (i !== index) continue
    while (form.pos < form.byteLength) {
      const part = form.chunk()
      if (part.name === 'EVNT') return part
      form.pos += part.byteLength & 1
    }
  }
  throw new Error('Missing ending events')
}

function* events(track, xmi) {
  let tick = 0, status = 0
  while (track.pos < track.byteLength) {
    if (xmi) {
      while (track.getUint8(track.pos) < 128) tick += track.byte()
    } else tick += track.vlq()
    if (track.getUint8(track.pos) >= 128) status = track.byte()
    else if (!status) throw new Error('Missing MIDI status')
    if (status === 0xff) {
      const type = track.byte()
      const data = track.take(track.vlq())
      if (type === 0x2f) {
        yield {tick}
        return
      }
      if (type === 0x51 && !xmi) yield {tick, tempo:data.getUint16(0) * 256 + data.getUint8(2)}
      continue
    }
    if (status === 0xf0 || status === 0xf7) {
      track.take(track.vlq())
      continue
    }
    const op = status >> 4, c = status & 15
    const a = track.byte(), b = op === 12 || op === 13 ? 0 : track.byte()
    if (op === 15 || a >= 128 || b >= 128) throw new Error('Invalid MIDI event')
    yield {tick, op, c, a, b, duration:xmi && op === 9 ? track.vlq() : null}
  }
}

// Accumulate tempo * ticks as an integer. At 48 kHz one microsecond is
// exactly 6/125 of a frame. Round absolute positions to nearest, ties even.
function frame(elapsed, ppqn) {
  const den = ppqn * 125, num = elapsed * 6
  const whole = Math.floor(num / den), twice = 2 * (num % den)
  return whole + Number(twice > den || twice === den && whole % 2 === 1)
}

function decodeEvents(stream, ppqn) {
  const notes = [], active = new Map()
  const channels = Array.from({length:16}, () => ({program:0, bank:0, pedal:false, held:[]}))
  const controls = channels.map(() => ({1:[], 7:[], 10:[], 11:[], 64:[], bend:[]}))
  let last = 0, elapsed = 0, tempo = 500000, frames = 0
  for (const {tick, op, c, a, b, duration, tempo:change} of stream) {
    elapsed += (tick - last) * tempo
    last = tick
    // XMIDI writes delays and explicit durations at a fixed 120 Hz.
    const t = ppqn ? frame(elapsed, ppqn) : tick * 400
    frames = Math.max(frames, t)
    if (change !== undefined) tempo = change
    if (op === undefined) continue
    const ch = channels[c], cc = controls[c]
    const key = c * 128 + a
    if (op === 12) ch.program = a
    else if (op === 14) cc.bend.push([t, (b << 7 | a) - 8192])
    else if (op === 11) {
      cc[a]?.push([t, b])
      if (a === 114) ch.bank = b // XMIDI timbre bank, used in the two ending cues.
      if (a === 64) {
        ch.pedal = b >= 64
        if (!ch.pedal) {
          for (const note of ch.held) note.end = t
          ch.held.length = 0
        }
      }
    } else if (op === 9 && b) {
      const note = {t, c, n:a, v:b, prog:c === 9 ? -1 : ch.program, bank:ch.bank}
      notes.push(note)
      if (duration !== null) {
        note.off = note.end = t + duration * 400
        frames = Math.max(frames, note.end)
      } else {
        if (!active.has(key)) active.set(key, [])
        active.get(key).push(note)
      }
    } else if (op === 8 || op === 9) {
      // Multiple tracks can overlap the same pitch on the same channel.
      const note = active.get(key)?.shift()
      if (!note) continue
      note.off = t
      if (ch.pedal) ch.held.push(note)
      else note.end = t
    }
  }
  if (!notes.length || !frames || [...active.values()].some(queue => queue.length)) return null
  // Some cues finish with the sustain pedal still down.
  for (const ch of channels) for (const note of ch.held) note.end = frames
  return {notes, controls, frames}
}
