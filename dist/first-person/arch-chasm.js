// These flat, four-tile squares depict the rock below an opening. At
// ground level the terrain pass can see which tiles actually drop away.
export const chasmMarker=o=>!o.actor&&!o.z&&(o.shape===793||o.shape===874)
  &&o.x>=2083&&o.x<=2127&&o.y>=1527&&o.y<=1563

const covers=(o,x,y)=>x<=o.x&&x>o.x-4&&y<=o.y&&y>o.y-4
const sides=[[0,1],[1,0],[0,-1],[-1,0]]

export function chasmProp(b,o,objects){
  if(chasmMarker(o))return true
  if(o.shape!==874||o.actor||o.z!==5)return false
  // The raised pieces line cellar stairs. Trace only the outside of
  // their union. In the smaller opening the squares overlap by three
  // tiles. No stone or timber should span the middle of either stair.
  const pieces=objects.filter(p=>p.shape===874&&!p.actor&&p.z===o.z)
  for(let x=o.x-3;x<=o.x;x++)for(let y=o.y-3;y<=o.y;y++){
    if(pieces.find(p=>covers(p,x,y))!==o)continue
    for(const [dx,dy] of sides){
      if(pieces.some(p=>covers(p,x+dx,y+dy)))continue
      b.origin(x+dx*.5,o.z*.5,y+dy*.5,Math.atan2(-dx,-dy))
      const wear=.5+.5*Math.sin(x*13+y*37+dx*8+dy)
      // The edge of the floor is at local Z zero. Fit a rough stone
      // course underneath it and a narrow timber trim along the cut.
      b.block('wood',0x573d2b,0,.37,.034,1,.217,.078)
      b.block('wood',0x79573d,0,.246,.054,1,.054,.112)
      b.box('stone',0x736657,0,.094,.027,.995,.252,.087)
      for(const s of [-1,1]){
        const size=.25+.078*s*wear
        b.rock('plaster',s<0?0x806b53:0x695949,.247*s,.045-size*.5,.025,
          .624,size,.137,.08*s*wear,0,.028*s)
      }
      if(b.near&&wear>.51){
        b.block('forged',0x4c4540,0,.363,.081,.103,.194,.026)
        for(const h of [.311,.419])b.cylinder('iron',0x998979,0,h,.098,.036,.022,.036,0,Math.PI/2)
      }
    }
  }
  return true
}
