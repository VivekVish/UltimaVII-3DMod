// The six bridge rail frames follow a stepped deck. The end frames rise
// from lift 0 to 3, the shoulders from 3 to 5 and the crown is level.
// Heights here are relative to each rail's own lift (0, 1 or 4). This
// also works for the higher causeway whose entire deck starts at lift 5.
const profile=[[.29,1.71],[1.71,.29],[1.21,1.91],[1.91,1.21],[.41,.41],[.41,.41]]
const dark=0x5b3d30,oak=0x946443,iron=0x4b4745
export const bridgeRail=s=>s===212||s===213||s===214

export function bridgeTimbers(o,block,detail){
  const [left,right]=profile[o.frame&31]||profile[4]
  // Each pair of rails is five tiles apart in the same 16-tile module.
  // Local Z points west after rotating a north/south span onto its side.
  const vertical=o.d>o.w
  const inward=(((vertical?o.x:o.y)&15)<8?1:-1)*(vertical?-1:1)
  const bottom=-o.z*.5-.32
  const beam=(x0,y0,x1,y1,z,h,d)=>{
    const run=x1-x0,rise=y1-y0
    block('wood',oak,(x0+x1)*.5,(y0+y1)*.5,z,Math.hypot(run,rise),h,d,Math.atan2(rise,run))
  }
  // Keep the sill flush against the planks, even at the stepped ends of
  // a span. The original floor modules still set the walking level.
  beam(-2,left-.18,2,right-.18,inward*.241,.39,.517)
  beam(-2,left+1.1,2,right+1.1,0,.16,.34)
  for(const side of [-1,1]){
    const x=side*1.83,y=(side<0?left:right)
    const run=y-bottom
    block('wood',dark,x,(y+1.27+bottom)*.5,0,.274,run+1.27,.317)
    if(run>.98){
      // Crosspieces from the paired rails meet under the deck. A knee
      // at each post leaves the centre of the sluice open.
      block('wood',dark,x,y-.56,inward*1.25,.338,.25,2.5)
      const low=y-Math.min(1.48,run-.15)
      if(side<0)beam(x,low,x+1.18,y-.26,0,.18,.24)
      else beam(x-1.18,y-.26,x,low,0,.18,.24)
    }
    if(detail){
      for(const level of [y+.04,y+1.22]){
        block('forged',iron,x,level,0,.308,.129,.343)
        block('brass',0xbe995a,x,level,-inward*.177,.054,.052,.019)
      }
      if(side<0)beam(x,y+1.06,0,(left+right)*.5,0,.117,.155)
      else beam(0,(left+right)*.5,x,y+1.06,0,.117,.155)
    }
  }
}
