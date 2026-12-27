// The first film has three attempts at the Gate. Keep the source timing
// between them, dolly through the hall instead of holding the first still,
// and allow each of the three recorded lines (including the echoes) to finish.
export const clamp = v => Math.max(0, Math.min(v, 1))
export function rise(a,b,t) {
  const x=clamp((t-a)/(b-a))
  return x*x*(3-2*x)
}
export const windowed = (a,b,c,d,t) => rise(a,b,t)*(1-rise(c,d,t))

export function endingTimeline(victory, text, voices, film) {
  const first = 6 + 150 / film.fps
  const hit = first + voices[0].duration + .18
  const hall = hit + Math.max(13.7,voices[1].duration+3)
  const story = hall + voices[2].duration + 1
  const speech = victory ? [first, hit, hall] : []
  const duration = victory ? story + 45 : 25
  const pages = victory ? [
    [hit+7.2,hit+10.1], [hit+10.2,hall-.15],
    [story,story+14], [story+14,story+26], [story+26,story+36.5], [story+36.5,duration]
  ] : [[1.9,7.9],[7.9,17],[17,20.6],[20.6,duration]]
  const lines = victory ? text.victory : text.departure
  const subtitles = [
    [first,first+4.16], [hit+.34,hit+6.92], [hall,hall+4.56],
    [hall+4.81,hall+6.32], [hall+6.64,hall+12.78], [hall+15.77,hall+20.24]
  ]
  function caption(t) {
    if (!victory) return ''
    const i = subtitles.findIndex(([start,end]) => t>=start && t<end)
    return text.voices[i] || ''
  }
  function at(t) {
    const page=pages.findIndex(([start,end]) => t>=start && t<end)
    const [start,end] = pages[page] || [0,0]
    const opacity = page<0 ? 0 : windowed(start,start+.62,end-.58,end,t)
    const frame = t<first ? Math.max(0,(t-6)*film.fps) :
      150+54*clamp((t-first)/(hit-first))
    const stage = t>=duration ? 4 : speech.filter(s => t>=s).length
    return {t,stage,page,opacity,words:lines[page]||'',frame, victory, first, hit, hall, story,
      fade:windowed(0,1.4,duration-.9,duration,t),sinceHit:t-hit,sinceHall:t-hall}
  }
  return {duration,speech,at,caption}
}
