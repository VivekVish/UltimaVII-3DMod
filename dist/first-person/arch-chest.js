// Geometry is local to the container. The construction batch supplies its
// map rotation, floor height and the same aged timber as the room.
const signs = [-1,1]
const half = Math.PI / 2
const walnut = [0xa86d45,0x97613d,0xad7650,0x905936,0xae7142,0x995f3a,0x895333]
const edge = 0x78452e, shadow = 0x39231b, iron = 0x494445, rim = 0x766856

export function chest(b,w,d,h,coffer,o={}) {
  const {box,block,shade}=b
  const width=w*.81, depth=d*.76, height=Math.max(.5,h)
  shade(0,0,0,w*1.6,d*1.7)
  // Generic boxes also serve as distant scenery. Only proper chests get
  // the fitted lid, lock, carrying rings and individually pinned straps.
  if (!coffer) {
    box('wood',0x895c3d,0,height*.45,0,width,height*.9,depth)
    box('wood',edge,0,height*.91,0,width+.04,.07,depth+.04)
    box('wood',0xa17341,0,height*.98,0,width,.09,depth)
    for (const s of signs) block('wood',edge,s*width*.35,height*.5+.025,0,.1,height+.05,depth+.078)
    return
  }
  const seed=Math.abs((o.x*31+o.y*17+o.z*7)|0)
  const brass=seed%2 ? 0xc39253 : 0xb98549
  const grain=i=>walnut[(seed+i*3)%walnut.length]
  const H=height+.045, X=width/2, Z=depth/2
  const strap=Math.min(.104,width*.086), pin=Math.min(.038,strap*.44)
  const band=width*(.332+.014*(seed%3))
  const bevel=b.near ? b.beam : block

  // Separate feet support a rebated plinth. A dark carcass shows through
  // the narrow joints between the chest boards and below the lid.
  for(const sx of signs)for(const sz of signs)
    block('wood',edge,sx*(X-.117),H*.052,sz*(Z-.105),.154,H*.104,.142)
  bevel('wood',edge,0,H*.15,0,width+.016,H*.105,depth+.016)
  block('wood',shadow,0,H*.446,0,width-.034,H*.504,depth-.034)
  if (b.near) {
    for(let i=0;i<3;i++) bevel('wood',grain(i),0,H*(.282+.155*i),0,width,H*.147,depth)
  } else block('wood',grain(1),0,H*.437,0,width,H*.46,depth)
  bevel('wood',edge,0,H*.738,0,width+.03,H*.106,depth+.03)
  block('wood',shadow,0,H*.849,0,width-.018,H*.122,depth-.018)

  // Lid planks are clamped between end rails. Keep the upper surface
  // near the original support height for objects placed on the chest.
  const count=b.near ? (d>1 ? 7 : 4) : 1
  const pitch=depth/count
  for(let i=0;i<count;i++) bevel('wood',grain(i+2),0,H*.872,(i+.5-count*.5)*pitch,
    width-.127,H*.164,pitch-.006)
  for(const s of signs) bevel('wood',edge,s*(X-.031),H*.875,0,.065,H*.17,depth+.006)

  for(const s of signs) {
    const x=s*band
    // Fold the forged bands over the lid and split them at its hinge line.
    bevel('forged',iron,x,H*.964,0,strap,H*.049,depth+.062)
    for(const t of signs) {
      block('forged',iron,x,H*.397,t*(Z+.008),strap,H*.544,.031)
      block('forged',iron,x,H*.829,t*(Z+.02),strap,H*.292,.03)
    }
    if(!b.near)continue
    b.cylinder('forged',rim,x,H*.68,-Z-.034,.053,strap*1.42,.053,half)
    for(const t of signs) {
      for(const y of [.218,.555,.785])
        b.rock('brass',brass,x,H*y,t*(Z+(y>.68?.035:.024)),pin,pin,pin*.56)
      for(const z of [.16,.425])
        b.rock('brass',brass,x,H*.99,t*depth*z,pin,pin*.54,pin)
      // Protective corner plates wrap the base and the lip.
      block('forged',iron,s*(X-.041),H*.204,t*(Z-.034),.115,H*.188,.114)
      block('forged',rim,s*(X-.04),H*.782,t*(Z-.037),.113,H*.17,.123)
    }
    // A hanging ring on a pair of short projecting iron staples.
    const handle=Math.min(depth*.38,.375)
    for(const t of signs) {
      const z=t*handle*.305
      block('forged',iron,s*(X+.009),H*.492,z,.027,H*.213,.061)
      b.cylinder('brass',brass,s*(X+.035),H*.522,z,.044,.072,.044,0,0,half)
    }
    b.ring('forged',rim,s*(X+.061),H*.426,0,handle,H*.355,.184,0,0,half)
  }

  // Broad bronze hasp on the front, with a raised octagonal escutcheon.
  const plate=Math.min(.236,H*.41), slot=plate*.119
  bevel('forged',iron,0,H*.951,Z-.092,plate*.49,H*.08,.252)
  block('forged',iron,0,H*.786,Z+.026,plate*.49,H*.347,.043)
  b.tower('forged',iron,0,H*.582,Z+.036,plate*1.16,.082,plate*1.16,0,half)
  b.tower('brass',brass,0,H*.582,Z+.083,plate,.023,plate,0,half)
  if(!b.near)return
  b.cylinder('brass',brass,0,H*.823,Z+.051,.042,plate*.73,.042,half)
  b.cylinder('iron',0x181515,0,H*.618,Z+.097,slot*1.74,.009,slot*1.74,0,half)
  block('iron',0x181515,0,H*.545,Z+.098,slot*.9,plate*.302,.008)
  for(const s of signs)
    b.rock('brass',0xe3bd7d,s*plate*.338,H*.582,Z+.095,.023,.023,.014)
}
