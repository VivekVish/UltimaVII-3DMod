import {flexEntry} from './intro-data.js'

// ENDGAME.DAT is an IFF FORM. Payloads include the game's eight-byte
// resource names. Odd-length chunks are followed by a single pad byte.
export function endingEntry(bytes, index) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 12 || data.getUint32(0) !== 0x464f524d || data.getUint32(8) !== 0x454e4447)
    throw new Error('Invalid Black Gate ending archive')
  const end = 8 + data.getUint32(4)
  if (end > bytes.length) throw new Error('Truncated ending archive')
  for (let p = 12, i = 0; p + 8 <= end; i++) {
    const size = data.getUint32(p + 4)
    p += 8
    if (p + size > end) throw new Error('Truncated ending resource')
    if (i === index) return bytes.subarray(p, p + size)
    p += size + (size & 1)
  }
  throw new Error('Missing ending resource')
}

export function endingText(readFile) {
  // Use the supplied Exult message table and MAINSHP scroller. Keep all
  // story text in the installation, including the alternate ending.
  const decode = new TextDecoder('windows-1252')
  const table = decode.decode(flexEntry(readFile('exult.flx'),35))
  const lines = new Map()
  for (const [,id,text] of table.matchAll(/^0x([\da-f]+):([^\r\n]*)/gim)) {
    lines.set(parseInt(id,16), text.trim())
  }
  function page(start, count = 1) {
    const text = Array.from({length:count}, (_,i) => lines.get(start + i) || '')
    return text.join('\n').trim().replace(/([^\n])\n(?=[^\n])/g,'$1 ')
  }
  const departure = decode.decode(flexEntry(readFile('mainshp.flx'),21))
    .replace(/\\C/g,'').trim().split(/(?:\r?\n){2,}/).map(s => s.replace(/\r?\n/g,' '))
  // The second printed line spans a sentence break. Split at the pause
  // in the recording instead of retaining the original 320px line wraps.
  const [retort, warning] = page(0x51a).split(/(?<=!) +/)
  return {
    voices:[page(0x515),page(0x516),page(0x519),retort,
      [warning,page(0x51b,2)].filter(Boolean).join(' '),page(0x51d,2)],
    victory:[page(0x517),page(0x518),page(0x521,11),page(0x52c,9),page(0x535,8),page(0x53d,5)],
    departure:[...departure,page(0x513),page(0x514)]
  }
}
