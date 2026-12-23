// The Emp platforms consist of four 4x4 nest sprites. Their original ladder
// steps are a tile apart and one lift higher at each joint. Build in place
// so the ropes land on the same openings as the walkable Exult stair.
const half=Math.PI/2
const sides=[-1,1], oak=0x986945, bark=0x674333, hemp=0xc4996b, iron=0x615044
const key=(x,y)=>y*4096+x

export function ladderTiles(objects) {
  const tiles=new Set()
  for (const o of objects) {
    if (o.shape!==705 && o.shape!==714) continue
    for (let i=0;i<o.w;i++) for(let j=0;j<o.d;j++) tiles.add(key(o.x-i,o.y-j))
  }
  return tiles
}

export function ladder(b,o) {
  // Local X crosses the tread, local +Z points downhill.
  const downhill=o.shape===705 ? (o.frame===0?1:-1) : (o.frame===0?-1:1)
  const tilt=Math.atan(.5)*downhill
  const {block,cylinder}=b
  // Two short planks per tread blend the original half-metre step height.
  for (const s of sides) {
    const z=s*.25, y=.321-downhill*z*.5
    block('boards',oak,0,y,z,1.93,.133,.459)
    for (const t of sides) {
      cylinder('iron',iron,t*.743,y+.069,z,.065,.022,.065)
      if (b.near) block('wood',bark,t*.913,y+.023,z,.053,.162,.084)
    }
  }
  for (const s of sides) {
    block('wood',bark,s*.754,.184,0,.158,.183,1.147,0,tilt)
    cylinder('wood',oak,s*.891,.756,0,.107,1.174,.107)
    cylinder('wood',hemp,s*.891,1.265,0,.081,1.169,.081,0,half+tilt)
    cylinder('wood',hemp,s*.891,.835,0,.046,1.169,.046,0,half+tilt)
    for (const y of [.39,1.28]) cylinder('wood',hemp,s*.891,y,0,.157,.118,.157)
  }
  if(!o.z) {
    b.shade(0,0,0,2.7,1.88)
    for (const s of sides) b.box('stone',0x807562,s*.759,.122,.26*downhill,.369,.334,.44)
  }
}

function rail(b,x,z,yaw,edge) {
  b.origin(x,edge,z,yaw)
  for (const t of sides) b.block('wood',oak,t*.416,.562,0,.083,1.21,.083,t*.028)
  for (let j=0;j<4;j++) b.block('wood',j===3?hemp:oak,0,.2+j*.279,0,1.03,j===3?.091:.051,.081)
  for (const t of sides) b.block('wood',bark,t*.2,.513,0,.067,.759,.057,.54*t)
}

export function nest(b,o,access) {
  const sx=o.frame&1?1:-1, sz=o.frame&2?1:-1
  const x=o.x-1.5,z=o.y-1.5, y=o.z*.5
  // Solid deck from below, split boards above. Exposed ends follow the
  // same seams on adjacent modules and sit flush with the ladder.
  b.block('wood',bark,0,.251,0,4,.238,4)
  for (let i=0;i<9;i++) b.block('boards',i%3===0?0xac764f:oak,0,.426,(i-4)*4/9,4,.14,.435)
  b.block('wood',oak,0,.289,sz*1.957,4.189,.381,.221)
  b.block('wood',oak,sx*1.957,.289,0,.221,.381,4.187)
  for (let i=0;i<4;i++) {
    const dx=o.x-i, dz=o.y-i
    if (!access.has(key(dx,o.y+(sz>0?1:-4)))) rail(b,dx,z+sz*1.853,0,y+.497)
    if (!access.has(key(o.x+(sx>0?1:-4),dz))) rail(b,x+sx*1.853,dz,-half,y+.497)
  }
  const cx=x-2*sx, cz=z-2*sz
  b.origin(cx,y,cz)
  // Cantilever brackets tie each outer corner to the living central tree.
  const a=Math.atan2(sx,sz), distance=Math.SQRT2*3.25
  b.block('wood',bark,sx*1.625,.09,sz*1.625,.283,.346,distance,0,0,a)
  b.block('wood',oak,sx*1.893,-.72,sz*1.893,.274,.312,
    Math.hypot(distance-.78,1.61),0,-Math.atan(1.61/(distance-.78)),a)
  for (const p of [-1.42,-.89,-.38]) {
    const t=(p+1.62)/1.61, pos=.573+2.621*t
    b.cylinder('wood',hemp,sx*pos,p,sz*pos,.48,.126,.48,0,half+.405,a)
  }
  // A weathered support carries the roof at each corner. The canopy has
  // no opaque walls, and leaves every access route open.
  const px=3.54*sx, pz=3.54*sz
  b.cylinder('wood',bark,px,1.88,pz,.194,3.14,.194)
  for (const level of [.67,1.523,3.191]) b.cylinder('wood',hemp,px,level,pz,.244,.153,.244)
  if (sx>0) b.block('wood',bark,0,3.312,pz,7.384,.229,.202)
  if (sz>0) b.block('wood',bark,px,3.312,0,.21,.226,7.367)
  if (o.frame!==0) return
  for (let j=0;j<3;j++) {
    const diameter=11.239-j*3.31
    b.spire('straw',j%2?0xb19153:0xbc9c61,0,4.388+j*.563,0,diameter,2.133-j*.478,diameter,0,0,Math.PI/8)
  }
  for(let i=0;i<8;i++) {
    const a=Math.PI*(i+.5)/4
    b.block('wood',oak,2.698*Math.sin(a),4.206,2.698*Math.cos(a),.154,.177,5.811,0,.364,a)
  }
  b.tower('boards',bark,0,5.997,0,1.39,.552,1.39)
}
