// Exult places the hot spot at the south-east tile. Inamo's original
// footprint overlaps the wall, so his visible body sits on its south side.
export const isChristopher=o=>o.shape===867&&o.frame===0&&o.x===1072&&o.y===2199
export const isInamo=o=>o.shape===414&&o.frame===26&&o.x===1066&&o.y===2182
// The mill uses the same five-tile sheets, with both heads to the north.
export const isMillVictim=o=>o.shape===867&&o.x===1671&&o.z===0&&
  (o.frame===1&&o.y===486||o.frame===2&&o.y===477)
export const stableMark=o=>o.shape===912&&(o.frame<4||o.frame>=24&&o.frame<32)&&
  (o.x>=1056&&o.x<=1085&&o.y>=2176&&o.y<=2207||
    o.frame<4&&o.z===0&&o.x>=1664&&o.x<=1672&&o.y>=472&&o.y<=487)
export function stablePlacement(o) {
  if(isChristopher(o)||isMillVictim(o)) return {x:o.x-2,z:o.y-2,width:2.48,height:.42,depth:2.48}
  if(isInamo(o)) return {x:o.x-1,z:o.y-.8,width:2.54,height:2.25,depth:1.62}
}
