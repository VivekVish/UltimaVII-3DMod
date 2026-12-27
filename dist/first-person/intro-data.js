// Black Gate keeps the intro's sprite layers in ENDSHAPE, and the performance
// track and caption text in MAINSHP. Keep these in memory for this viewing only.
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

export function flexEntry(bytes, index) {
  const data = view(bytes)
  if (index < 0 || index >= data.getUint32(84, true)) throw new Error('Missing intro resource')
  const offset = data.getUint32(128 + 8 * index, true)
  const length = data.getUint32(132 + 8 * index, true)
  if (!length || offset + length > bytes.length) throw new Error('Invalid intro resource')
  return bytes.subarray(offset, offset + length)
}

// RLE scan lines are positioned relative to a common anchor, including
// negative coordinates. Leave gaps transparent so the layers can overlap.
export function paintFrame(shape, frame, plot) {
  const data = view(shape)
  if (4 + frame * 4 >= data.getUint32(4, true)) throw new Error('Missing intro pose')
  let cursor = data.getUint32(4 + frame * 4, true) + 8
  function word() {
    cursor += 2
    return data.getInt16(cursor - 2, true)
  }
  for (let line; (line = word());) {
    let left = line >> 1, x = word()
    const y = word()
    while (left > 0) {
      const run = line & 1 ? data.getUint8(cursor++) : left * 2
      const count = run >> 1
      if (!count || count > left) throw new Error('Invalid intro scan line')
      const color = data.getUint8(cursor)
      for (let i = 0; i < count; ++i) plot(x++, y, run & 1 ? color : data.getUint8(cursor++))
      if (run & 1) ++cursor
      left -= count
    }
  }
}

// Sample the installed artwork at its original coordinates. The first
// texture layer preserves the painted shadows. The rest are masks for
// the two partial appearances and the final emergence from the plasma.
const width = 144, height = 180
function layer(shapes, number, frame, dx = 0, dy = 0) {
  const pixels = new Uint8Array(width * height)
  paintFrame(flexEntry(shapes, number), frame, (x, y, color) => {
    pixels[(y + dy + 76) * width + x + dx + 72] = color + 1
  })
  return pixels
}

function smooth(values, radius, step) {
  const result = new Uint8Array(values.length)
  const area = (radius + 1) ** 2
  for (let i = 0; i < result.length; i++) {
    let sum = 0
    for (let j = -radius; j <= radius; j++) sum += (values[i + j * step] || 0) * (radius + 1 - Math.abs(j))
    result[i] = Math.round(sum / area)
  }
  return result
}

export function readPortrait(shapes, palettes) {
  const palette = flexEntry(palettes, 2)
  const red = color => color && palette[6 * (color - 1)]
  const face = layer(shapes, 31, 0, 0, -49)
  for (const pixels of [layer(shapes, 32, 0, 0, -12), layer(shapes, 32, 6, 0, -12),
    layer(shapes, 30, 0), layer(shapes, 30, 1)]) {
    for (let i = 0; i < pixels.length; i++) if (pixels[i]) face[i] = pixels[i]
  }
  const profile = new Uint8Array(height)
  for (let y = 0; y < height; y++) {
    const row = face.subarray(y * width, (y + 1) * width)
    const left = row.findIndex(Boolean), right = row.findLastIndex(Boolean)
    profile[y] = left < 0 ? 0 : right - left + 1
  }
  const shade = smooth(smooth(face.map(i => 4 * red(i)), 2, 1), 2, width)
  const layers = [shade]
  function mask(number, frame, dx, dy) {
    const pixels = layer(shapes, number, frame, dx, dy).map(x => x && 255)
    layers.push(smooth(smooth(pixels, 5, 1), 5, width))
  }
  for (let i = 0; i < 10; i++) mask(33, i, -53, -68)
  for (let i = 0; i < 10; i++) mask(34, i, 0, -45)
  for (let i = 0; i < 16; i++) mask(35, i, 0, 0)

  // Recover the jaw travel, visible throat and lip width of each viseme
  // from the chin silhouette and the incandescent pixels in that frame.
  const mouths = [null], eyes = [null]
  for (let i = 1; i <= 14; ++i) {
    const bottom = new Uint8Array(18)
    let area = 0, extent = 0, top = 22
    paintFrame(flexEntry(shapes, 30), i, (x, y, c) => {
      const r = red(c + 1)
      if (x >= -9 && x < 9 && r > 6) bottom[x + 9] = Math.max(y, bottom[x + 9])
      if (r < 60) return
      area++
      if (Math.abs(x) < 15) top = Math.min(top, y)
      extent = Math.max(extent, Math.abs(x))
    })
    const chin = bottom.reduce((a,b) => a+b, 0) / bottom.length
    mouths.push([Math.max(0, chin - 60.8), Math.min(1, area / 1200),
      Math.min(36, extent || 36), 22 - top])
  }
  for (let i = 1; i <= 10; ++i) {
    let glow = 0
    paintFrame(flexEntry(shapes, 32), i, (x, y, c) => {
      if (red(c + 1) === 63) ++glow
    })
    eyes.push([Math.min(1, glow / 326), i === 10 ? 0 : Math.floor((i - 1) / 3) - 1, i === 10 ? 1 : 0])
  }
  return {width, height, profile: smooth(profile, 4, 1), layers, mouths, eyes}
}

const captionStarts = [.25, 1.7, 5.25, 8.2, 10.55, 12.9, 16, 19.95, 22.7, 27.2, 32.4, 36.4, 39.65, 42.4, 44]
export function readPerformance(main) {
  const lines = new TextDecoder().decode(flexEntry(main, 13)).split(/\r?\n/)
  const track = view(flexEntry(main, 15))
  const cues = []
  for (let i = 0; i < track.byteLength; i += 3) {
    cues.push({time: track.getUint16(i, true) / 60, code: track.getUint8(i + 2)})
  }
  // The last few records can run backwards in the file. Sort once, so
  // playing forward and seeking into the same syllable give the same pose.
  cues.sort((a,b) => a.time - b.time)
  const mouths = [{time:-3, frame:1}]
  const eyes = [{time:-3, frame:3}, {time:-1.95, frame:5}, {time:-1.65, frame:4},
    {time:-1.15, frame:10}, {time:-.6, frame:4}]
  let brow = 1, lid = 0
  for (const {time, code} of cues) {
    if (code >= 9 && code <= 22) mouths.push({time, frame:code - 8})
    if (code < 1 || code > 7) continue
    if (code <= 3) brow = code - 1
    else if (code <= 6) lid = code - 4
    eyes.push({time, frame:code === 7 ? 10 : 1 + 3 * brow + lid})
  }
  return {eyes, mouths, caption(t) {
    const index = captionStarts.findLastIndex(start => t >= start)
    return index >= 0 && index < captionStarts.length - 1 ? lines[index] || '' : ''
  }}
}

export function poseAt(track, shapes, time, blend) {
  const index = Math.max(0, track.findLastIndex(cue => cue.time <= time))
  const {frame, time:start} = track[index]
  if (!index || time >= start + blend) return shapes[frame]
  const prev = shapes[track[index - 1].frame]
  const u = Math.min(1, (time - start) / Math.min(blend, (track[index + 1]?.time ?? Infinity) - start))
  return shapes[frame].map((value,k) => prev[k] + (value - prev[k]) * u * u * (3 - 2 * u))
}
