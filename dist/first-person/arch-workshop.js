// Usecode 06c1 stores one complete scene over the workshop before it
// moves the props to the floor. Match only the original placements.
const blood=new Map([[2235,1907,3],[2228,1909,1],[2230,1909,0],[2233,1908,2],
  [2234,1911,3],[2232,1913,2]].map(([x,y,f])=>[y*4096+x,f]))

function victim(o) {
  return o.shape===867 && o.frame===3 && o.x===2234 && o.y===1913
}
function mark(o) {
  return o.shape===912 && o.frame<4 && blood.get(o.y*4096+o.x)===o.frame
}
function workshopCandle(o) {
  return o.shape===338 && o.frame===9 && (o.x===2228 || o.x===2234) &&
    (o.y===1908 || o.y===1913)
}
export function workshopBucket(o) {
  return o.shape===810 && o.frame===2 && o.x===2236 && o.y===1906
}
export function storedWorkshopProp(o) {
  return o.z===6 && (victim(o) || mark(o) || workshopCandle(o) || workshopBucket(o))
}

// The zero-height picture and stains are raised a lift for sprite
// ordering. The floor (shape 189) and candlesticks are at ground level.
export const workshopMark=o=>o.z===1 && mark(o)
export const workshopVictim=o=>o.z===1 && victim(o)

export function workshopFocus(dest,objects){
  if(dest?.name!=='Alagner’s workshop'||dest.x!==2230||dest.y!==1910)return
  const body=objects?.find(workshopVictim)
  if(body)return {x:body.x-2,y:body.y-2,height:.17,id:body.id}
}

export function sceneCrystal(o,objects){
  if(!o||!workshopVictim(o))return
  return objects?.find(b=>b.shape===729&&b.x===2217&&b.y===1910&&b.z===2)
}

// The original frame shows a full red pail. Keep the contents just
// below the iron rim, with a few dark runs down the staves.
export function bloodPail(b) {
  b.cylinder('wood',0x63402b,0,.221,0,.56,.44,.56)
  for(let i=0;i<16;i++) {
    const a=i*Math.PI/8
    b.box('wood',i%3?0x8d5a37:0x9f7042,.288*Math.sin(a),.241,.288*Math.cos(a),
      .11,.481,.032,0,0,a)
  }
  for(const y of [.045,.366,.444])b.cylinder('forged',0x544541,0,y,0,.653,.033,.653)
  b.cylinder('polished',0x490a11,0,.468,0,.55,.007,.55)
  b.ball('polished',0x610b15,0,.47,0,.536,.009,.536)
  b.ring('forged',0x474346,0,.396,0,.715,.628,.151,0,.31)
  for(const k of [-1,1])b.ball('forged',0x796958,.319*k,.4,0,.05,.052,.055)
  for(let i=0;i<4;i++){
    const a=(i-3)*Math.PI/8,h=.132+.09*Math.sin(i*7)
    b.ball('polished',0x520911,.308*Math.sin(a),.481-h/2,.308*Math.cos(a),
      .022,h,.023)
  }
  b.shade(0,0,0,.96,.96)
}
