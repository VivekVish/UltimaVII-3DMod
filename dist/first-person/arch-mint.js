const sides=[-1,1]
const oak=0xb17943, walnut=0x714125, recess=0x432519, bronze=0x9a612e, brass=0xe8b859

// The Royal Mint's 283:0 has a broad green writing surface and a pair of
// drawer banks facing the chair to the east (local -Z). Keep the leather,
// binding and wood at the same two-lift height as the loose desk items.
export function mintDesk(b,o) {
  if(o.x!==968 || o.y!==1289 || o.z!==0 || o.frame!==0 || o.w!==3 || o.d!==5 || o.h!==2)return false
  b.shade(0,0,0,7.5,4.5)
  b.box('wood',walnut,0,.894,0,4.84,.134,2.84)
  b.block('linen',0x21513a,0,.98,0,3.78,.04,1.78)
  for(const t of sides) {
    b.block('wood',oak,0,.98,t*1.161,4.78,.04,.458)
    b.block('wood',oak,t*2.161,.98,0,.458,.04,1.864)
    b.block('brass',brass,0,.98,t*.911,3.864,.04,.042)
    b.block('brass',brass,t*1.911,.98,0,.042,.04,1.78)
    const x=t*1.65
    b.block('wood',recess,x,.46,0,1.22,.76,2.42)
    b.box('wood',walnut,x,.064,0,1.32,.128,2.59)
    if(!b.near)continue
    b.shade(x,0,0,2.25,4)
    b.block('wood',walnut,x,.156,0,1.26,.062,2.55)
    b.block('wood',walnut,x,.508,1.214,1.12,.557,.066)
    b.block('wood',oak,0,.829,t*1.329,4.68,.038,.065)
    for(const s of sides) {
      // A low relief on each corner, clear of the loose paperwork.
      b.block('brass',bronze,t*1.911,.997,s*.911,.208,.016,.208,0,0,Math.PI/4)
      b.cylinder('brass',brass,t*1.911,1.004,s*.911,.135,.014,.135)
      b.block('wood',walnut,x+s*.598,.51,0,.085,.65,2.534)
      b.box('wood',walnut,x+s*.638,.505,0,.08,.517,2.24)
      b.block('wood',oak,x+s*.55,.509,-1.26,.058,.653,.046)
    }
    for(const y of [.35,.67]) {
      b.box('wood',walnut,x,y,-1.243,1.016,.295,.089)
      b.box('wood',oak,x,y,-1.291,.888,.202,.043)
      b.block('brass',bronze,x,y+.02,-1.32,.13,.13,.033,Math.PI/4)
      b.ball('brass',brass,x,y+.053,-1.357,.084,.073,.092)
      b.ring('brass',brass,x,y-.014,-1.38,.16,.154,.126,0,.19)
    }
  }
  return true
}
