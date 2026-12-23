// Glass partitions and retracting iron walls share their native collision
// hull with the rest of the room. Only the visible surfaces change here.
const sides=[-1,1],half=Math.PI/2
const iron=0x383b3b,steel=0x84827d,bronze=0x765132,brass=0xc2985c,gold=0xdbb477

export function glassPartition(b,w,h,f) {
  // A single two-sided sheet. The leading is held at the outside edges
  // and above eye level, leaving a clear view to the next chamber.
  b.panel('clearGlass',f&1?0xb1d6d6:0xf3d39f,0,h/2,0,w-.14,h-.19)
  b.shade(0,0,0,w+.73,.76)
  const width=w-.186
  for(const s of sides) {
    const x=s*(w/2-.064)
    b.beam('forged',iron,x,h/2,0,.128,h,.217)
    b.block('brass',bronze,x-s*.067,h/2,0,.028,h,.09)
    b.beam('forged',iron,0,s>0?h-.058:.058,0,width,.116,.253)
    b.block('brass',brass,0,s>0?h-.123:.123,0,width,.022,.111)
    b.block('forged',iron,s*width*.316,h/2,0,.023,h-.2,.052)
    if(!b.near)continue
    for(const t of sides) {
      b.block('brass',brass,x,h/2,t*.111,.016,h,.012)
      b.block('brass',bronze,0,s>0?h-.064:.064,t*.124,width,.018,.012)
    }
  }
  b.block('forged',iron,0,h-.354,0,width,.031,.059)
  if(!b.near)return
  // Small coloured lights and diamond-shaped leadwork in the transom.
  for(let i=0;i<8;i++) {
    const x=width*((i+.5)/8-.5)
    for(const s of sides)b.block('forged',steel,x+s*.115,h-.24,0,.313,.016,.027,-s*.733)
    b.block('brass',bronze,x,h-.302,0,.087,.087,.038,half/2)
    b.block('polished',i%2?0x33716e:0x33556d,x,h-.302,0,.062,.062,.045,half/2)
  }
  for(const s of sides)for(const t of sides) {
    const y=t>0?h-.512:.25
    const x=s*(width/2-.161)
    b.block('forged',iron,x,y,0,.411,.025,.043,s*t*-.785)
    b.block('brass',brass,x,y,0,.086,.086,.05,half/2)
    b.beam('brass',bronze,s*(w/2-.062),t>0?h-.117:.117,0,.123,.224,.249)
    b.cylinder('brass',gold,s*(w/2-.062),t>0?h-.123:.123,0,.049,.271,.049,0,half)
  }
}

// USECODE 0x832 walks frames 4 to 0 then replaces the panel with an
// invisible 935/936. 0x833 reverses the sequence. Each step adds one
// lift, with a fixed sill and the same heavy cap descending into the floor.
export function ironShutter(b,w,h,f) {
  const rows=Math.min(5,(f&31)+1)
  const rise=h/5,top=rows*rise
  b.shade(0,0,0,w+.9,.98)
  b.block('forged',iron,0,top/2,0,w-.053,top,.263)
  for(let i=0;i<rows;i++) {
    const y=top-rise*(i+.5)
    b.beam('forged',i%2?0x727678:0x646a70,0,y,0,w-.134,rise-.018,.316)
    b.block('forged',iron,0,y-rise*.36,0,w-.041,.063,.355)
    if(!b.near)continue
    for(const s of sides)for(const t of sides) {
      b.tower('brass',bronze,s*(w/2-.25),y,t*.194,.091,.037,.091,0,half)
      b.tower('brass',brass,s*(w/2-.25),y,t*.217,.051,.025,.051,0,half)
      b.block('brass',bronze,s*(w/2-.538),y-rise*.36,t*.179,.426,.017,.01)
    }
  }
  for(const s of sides) {
    b.beam('forged',iron,s*(w/2-.095),top*.5,0,.172,top,.454)
    b.block('forged',steel,s*(w/2-.246),top*.5,0,.141,top-.032,.379)
    b.block('brass',bronze,s*(w/2-.308),top*.5,0,.029,top-.052,.391)
  }
  b.beam('forged',iron,0,top-.069,0,w-.017,.138,.512)
  b.block('brass',brass,0,top-.096,0,w-.044,.017,.528)
  if(!b.near)return
  for(const s of sides) {
    for(let i=-4;i<=4;i++)b.tower('brass',brass,i*w*.101,top-.052,s*.263,.043,.021,.043,0,half)
    if(rows<2)continue
    // A rosette of brass and dark steel moves with the upper panel.
    const y=top-.589
    b.beam('forged',iron,0,y,.184*s,.51,.51,.056,half/2)
    b.tower('brass',brass,0,y,.214*s,.459,.031,.459,0,half)
    b.tower('forged',iron,0,y,.238*s,.407,.039,.407,0,half)
    b.tower('brass',bronze,0,y,.259*s,.206,.032,.206,0,half)
    b.tower('brass',gold,0,y,.279*s,.123,.018,.123,0,half)
    for(let i=0;i<8;i++) {
      const a=i*half/2
      b.block('brass',brass,.152*Math.sin(a),y+.152*Math.cos(a),s*.258,.032,.075,.012,-a)
    }
  }
}
