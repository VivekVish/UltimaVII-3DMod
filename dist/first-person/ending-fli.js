// ENDGAME.DAT holds three 8-bit Autodesk Animator films. Decode the
// palette, initial scan lines and changes once so the player can seek
// directly to any source frame, including a frame with no changes.
export function readFilm(bytes) {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const word = at => file.getUint16(at, true)
  const size = at => file.getUint32(at, true)
  const check = valid => {
    if (!valid) throw new Error('Invalid Black Gate ending film')
  }

  // The game prefixes a standard FLI with an eight-byte resource name.
  check(bytes.length >= 128)
  const start = word(4) === 0xaf11 ? 0 : 8
  check(bytes.length >= start + 128 && word(start + 4) === 0xaf11)
  const end = start + size(start)
  const count = word(start + 6), width = word(start + 8), height = word(start + 10)
  const speed = word(start + 16)
  check(end <= bytes.length && word(start + 12) === 8 && speed && count && width && height)
  check((width * height + 768) * count <= 16 * 1024 * 1024)

  const frames = [], palettes = []
  const pixels = new Uint8Array(width * height)
  const palette = new Uint8Array(768)
  let cursor = start + 128, limit = end
  function byte() {
    check(cursor < limit)
    return bytes[cursor++]
  }
  function u16() {
    check(cursor + 2 <= limit)
    cursor += 2
    return word(cursor - 2)
  }
  function colors() {
    let i = 0
    for (let packets = u16(); packets; --packets) {
      i += byte() * 3
      const stop = i + (byte() || 256) * 3
      check(stop <= palette.length)
      while (i < stop) {
        const value = byte()
        check(value < 64)
        palette[i++] = (value << 2) | (value >> 4)
      }
    }
  }
  function lines(delta) {
    const first = delta ? u16() : 0
    const last = delta ? first + u16() : height
    check(last <= height)
    for (let y = first; y < last; ++y) {
      let x = 0
      for (let packets = byte(); packets; --packets) {
        if (delta) x += byte()
        // LC and BRUN encode the same runs with opposite signs.
        const signed = (byte() << 24) >> 24
        const length = Math.abs(signed), offset = y * width + x
        check(length && x + length <= width)
        if (delta ? signed < 0 : signed > 0) {
          pixels.fill(byte(), offset, offset + length)
        } else {
          check(cursor + length <= limit)
          pixels.set(bytes.subarray(cursor, cursor + length), offset)
          cursor += length
        }
        x += length
      }
      check(delta || x === width)
    }
  }

  // The extra ring frame after the declared count only restores frame 0.
  for (let i = 0; i < count; ++i) {
    check(cursor + 16 <= end && word(cursor + 4) === 0xf1fa)
    const frameEnd = cursor + size(cursor)
    const chunks = word(cursor + 6)
    cursor += 16
    check(frameEnd >= cursor && frameEnd <= end)
    for (let j = 0; j < chunks; ++j) {
      check(cursor + 6 <= frameEnd)
      const type = word(cursor + 4)
      limit = cursor + size(cursor)
      cursor += 6
      // Film 1's initial BRUN counts an alignment byte outside its odd
      // frame length. Never consume the first byte of the following frame.
      if (type === 15 && limit === frameEnd + 1 && j === chunks - 1) limit = frameEnd
      check(limit >= cursor && limit <= frameEnd)
      if (type === 11) colors()
      else if (type === 12 || type === 15) lines(type === 12)
      else throw new Error('Unsupported Black Gate ending film chunk')
      cursor = limit
    }
    cursor = frameEnd
    frames.push(pixels.slice())
    palettes.push(palette.slice())
  }
  // Exult's playfli advances by speed * 10 ms per frame.
  return {width, height, frames, palettes, fps:100 / speed}
}
