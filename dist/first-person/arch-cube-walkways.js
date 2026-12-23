import * as T from './lib/three.module.min.js'
import {cubeFireTraps} from './cube.js'

const {PI,sin,cos,asin,min,max}=Math
const half=PI/2,quarter=PI/4,sides=[-1,1]
const bronze=0x925533,brass=0xd39751,gold=0xffce72,iron=0x463d41,ink=0x181620
const night=0x16213b,steel=0x8295ac,silver=0xd8e7ef,azure=0x378de0,ice=0x8ae5ff

// Every inlay is part of the floor record that carries it. Use flat
// strips for incised details and reserve solid edges for the silhouette.
function strip(b,finish,tint,x,y,z,w,d,angle=0){
  b.panel(finish,tint,x,y,z,w,d,1,0,-half,-angle)
}

// A warm grille appears only over supported cells of the original 2x2
// fire fields. The vanishing east and south spans take their grilles
// away with them. The double wall and clinker are cold around the slots.
const scorched=new Set()
for(const [x,z] of cubeFireTraps)
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)scorched.add((z-j)*4096+x-i)

function emberGrate(b,x){
  const plate=(finish,tint,u,y,v,w,d,a)=>strip(b,finish,tint,x+u,y,v,w,d,a)
  plate('forged',0x582e28,0,.502,0,.81,.713)
  plate('brass',0xc47338,0,.504,0,.719,.673)
  plate('polished',0x2a1924,0,.506,0,.674,.628)
  for(let j=-2;j<=2;j++){
    const u=.12*j,length=j%2?.463:j?.317:.52
    plate('flame',0x931900,u,.508,0,.094,length)
    plate('flame',j%2?0xff4207:0xff7513,u,.51,0,.063,length-.049)
    if(b.near){
      plate('flame',j%2?0xff8521:0xffcd69,u,.512,0,.026,length-.097)
      if(j!==2)b.block('forged',0x9a6043,x+u+.06,.511,0,.034,.018,.575)
    }
  }
  if(b.near)for(const s of sides)for(const t of sides){
    plate('brass',0x90512b,s*.306,.522,t*.262,.123,.123,quarter)
    plate('brass',0xffaf56,s*.306,.524,t*.262,.05,.05,quarter)
    plate('forged',iron,s*.306,.526,t*.262,.036,.013,-s*t*quarter)
  }
}

// The original landing and the core island each use four independent
// 829 quadrants around a one-tile cross. Match the four arc centres but
// cut back the ends so that even a single streamed quadrant stays inside
// its footprint. The south island uses silver, the core uses warm brass.
const arcs=new Map()
function arc(b,finish,tint,x,z,y,r,width,angle){
  const radius=r-width/2,inset=asin(.684/radius)
  if(!arcs.has(radius))
    arcs.set(radius,new T.RingGeometry(radius,r+width/2,22,1,-quarter+inset,half-2*inset))
  b.primitive(arcs.get(radius))(finish,tint,x,y,z,1,1,1,0,-half,-angle)
}

function platform(b,o){
  const sx=o.frame&1?1:-1,sz=o.frame&2?1:-1
  const x=-2.5*sx,z=-2.5*sz,axis=Math.atan2(sz,sx)
  const goal=o.y<2830,rim=goal?gold:silver,enamel=goal?bronze:steel
  for(const s of [-1,0,1]){
    strip(b,'forged',ink,s,.501,0,.023,3.735)
    strip(b,'forged',ink,0,.501,s,3.735,.023)
  }
  for(const s of sides){
    strip(b,'brass',enamel,s*1.84,.503,0,.055,3.744)
    strip(b,'brass',enamel,0,.503,s*1.84,3.744,.055)
    for(const t of sides){
      strip(b,'brass',rim,s*1.685,.506,t*1.685,.425,.041,-s*t*quarter)
      strip(b,'polished',night,s*1.785,.508,t*1.785,.139,.139,quarter)
      strip(b,'flame',goal?gold:ice,s*1.785,.51,t*1.785,.083,.083,quarter)
    }
  }
  arc(b,'polished',night,x,z,.503,3.27,.465,axis)
  for(const r of [1.91,3.045,3.49,3.71])
    arc(b,'brass',rim,x,z,.505,r,r===3.49?.057:.032,axis)
  arc(b,'flame',goal?gold:azure,x,z,.507,3.419,.024,axis)
  // Graduations and a four-point stone set at the middle of the arc.
  for(let i=-12;i<=12;i++){
    if(!b.near&&i%3)continue
    const a=axis+i*PI/72
    const bar=i%3?.112:.248,r=3.113+.5*bar
    strip(b,'brass',i%3?enamel:rim,x+r*cos(a),.509,z+r*sin(a),bar,i%3?.018:.036,a)
  }
  const inset=(finish,tint,r,y,w,d,a=0)=>
    strip(b,finish,tint,x+r*cos(axis),y,z+r*sin(axis),w,d,axis+a)
  inset('brass',rim,3.27,.511,.586,.586,quarter)
  inset('polished',ink,3.27,.514,.493,.493,quarter)
  inset('brass',enamel,3.27,.517,.331,.331)
  inset('flame',goal?gold:ice,3.27,.519,.199,.199,quarter)
  if(!b.near)return
  for(const s of sides){
    inset('brass',enamel,3.27+s*.687,.508,.464,.023)
    inset('brass',rim,3.27+s*.987,.509,.117,.117,quarter)
    const a=axis+s*.355
    strip(b,'brass',enamel,x+2.434*cos(a),.507,z+2.434*sin(a),.787,.018,a)
  }
  arc(b,'brass',enamel,x,z,.504,2.093,.024,axis)
}

function joint(b,o){
  const hub=o.frame===4
  const rim=hub&&o.y>2830?silver:gold
  const diamond=(finish,color,width,y)=>strip(b,finish,color,0,y,0,width,width,quarter)
  diamond('forged',ink,.662,.502)
  diamond('brass',rim,.593,.505)
  diamond('polished',night,.533,.508)
  diamond('brass',bronze,.338,.511)
  diamond('polished',ink,.283,.514)
  if(hub){
    // A small isometric cube set into the axle of the larger dial.
    const line=(x,z,a)=>strip(b,'flame',o.y>2830?ice:gold,x,.518,z,.18,.018,a)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      line(.144*cos(a),.144*sin(a),a+half)
      if(i%2===0)line(.082*cos(a+PI/6),.082*sin(a+PI/6),a+PI/6)
    }
  }else diamond('flame',silver,.149,.517)
  if(b.near)for(const s of sides)for(const t of sides){
    strip(b,'brass',rim,s*.133,.519,t*.133,.047,.047,quarter)
    strip(b,'brass',brass,s*.312,.507,t*.312,.28,.025,-s*t*quarter)
  }
}

function bridgeTile(b,x){
  // Moving spans have four cyan couplings. Neither the shape of the
  // emblem nor the highlights suggest a preferred direction of travel.
  const plate=(finish,color,y,w,d,a=0)=>strip(b,finish,color,x,y,0,w,d,a)
  plate('polished',night,.503,.938,.618)
  plate('brass',steel,.505,.416,.416,quarter)
  plate('polished',ink,.507,.362,.362,quarter)
  plate('flame',azure,.509,.296,.296,quarter)
  plate('polished',night,.511,.253,.253,quarter)
  plate('flame',ice,.513,.123,.123,quarter)
  for(const s of sides){
    strip(b,'flame',azure,x+s*.328,.508,0,.321,.038)
    if(b.near)for(const t of sides){
      strip(b,'brass',silver,x+s*.31,.509,t*.2,.309,.021,-s*t*quarter)
      strip(b,'brass',steel,x+s*.4,.51,t*.125,.158,.029,half)
    }
  }
}

// Fold the lower edge inwards under the deck. The visible end of a
// retracted span has a capped cross-section, with no braces in the gap.
function sill(d){
  const edge=[[.129,.019],[.069,.078],[.069,.211],[.004,.276],[.004,.444]]
  const g=new T.BoxGeometry(1,1,1,1,4,1),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const [cut,y]=edge[Math.round((p.getY(i)+.5)*4)]
    p.setY(i,y)
    p.setZ(i,Math.sign(p.getZ(i))*(d/2-cut))
  }
  g.computeVertexNormals()
  return g
}
const sills={1:sill(1),4:sill(4)}
const bezel=new T.CylinderGeometry(.047,.08,.015,4,1,true)

// 0810 spawns a different four-tile record in each orientation.
export function path(b,o){
  const active=o.shape===368&&o.frame===8||o.shape===369&&o.frame===5
  const w=max(o.w,o.d),d=min(o.w,o.d)
  const rim=active?silver:brass
  if(o.shape===370&&o.frame===9)b.origin(o.x,0,o.y,-half)
  // Flush ornamental faces share the same batches as the side rails.
  if(sills[d])b.primitive(sills[d])('forged',0x3e3940,0,0,0,w,1,1)
  else b.block('forged',ink,0,.238,0,w,.44,d-.008)
  b.block('plaster',active?0x7793b5:0x9996a0,0,.454,0,w-.008,.092,d-.008)
  for(const s of sides){
    b.block('brass',active?steel:bronze,0,.381,s*(d*.5-.029),w,.075,.055)
    b.block('forged',night,0,.486,s*(d*.5-.069),w,.034,.137)
    strip(b,'brass',rim,0,.505,s*(d*.5-.128),w,.021)
    strip(b,'flame',active?ice:0x476fa2,0,.507,s*(d*.5-.052),w-.014,active?.055:.019)
    b.panel('flame',active?azure:0x2d405c,0,.316,s*d*.5,w-.064,active?.047:.017,1,0,0,s>0?0:PI)
    if(!b.near)continue
    b.panel('brass',active?steel:bronze,0,.091,s*(d*.5-.067),w,.025,1,0,0,s>0?0:PI)
    for(const t of sides){
      const x=t*(w*.5-.088)
      b.block('brass',active?steel:bronze,x,.241,s*(d*.5-.039),.083,.317,.077)
      b.panel('flame',active?ice:0x6986ab,x,.199,s*d*.5,.027,.129,1,0,0,s>0?0:PI)
    }
  }
  if(d===4)return platform(b,o)
  if(w===1&&o.frame!==6&&o.frame!==9)return joint(b,o)
  for(let i=0;i<w;i++){
    const x=i+.5-w*.5
    // A rotated north–south span runs south along its local X axis.
    const tile=o.y*4096+o.x+(i+1-w)*(o.d>o.w?4096:1)
    if(i)strip(b,'forged',ink,x-.5,.501,0,.025,.729)
    if(scorched.has(tile))emberGrate(b,x)
    else if(active)bridgeTile(b,x)
    if(!b.near)continue
    for(const s of sides){
      b.primitive(bezel)('brass',rim,x,.514,s*.415,1,1,1)
      strip(b,'polished',ink,x,.522,s*.415,.068,.068,quarter)
      strip(b,'flame',active?ice:0x8096b3,x,.524,s*.415,.035,.035,quarter)
      strip(b,'brass',rim,x,.508,s*.39,.694,.014)
      for(const t of sides){
        strip(b,'brass',rim,x+t*.378,.51,s*.355,.104,.015,-s*t*quarter)
        strip(b,'brass',rim,x+t*.432,.508,s*.207,.232,.014,half)
      }
    }
  }
}

export function partition(b){
  // A line of etched glass and a central seal distinguish a closed
  // partition from an empty doorway without hiding the spans behind it.
  b.panel('clearGlass',0x94bdf7,0,1.25,0,3.966,2.465)
  for(const s of sides){
    b.block('forged',iron,1.952*s,1.25,0,.083,2.498,.132)
    b.block('brass',silver,1.952*s,1.25,0,.019,2.496,.151)
    b.block('forged',night,0,1.25+s*1.201,0,3.943,.094,.18)
    b.block('flame',azure,0,1.25+s*1.149,0,3.91,.016,.081)
    b.block('brass',bronze,0,1.25+s*1.192,0,3.94,.041,.199)
    for(const t of sides){
      b.block('brass',brass,s*1.679,1.25+t*.913,0,.744,.037,.094,-s*t*quarter)
      b.block('brass',brass,s*1.921,1.25+t*1.13,0,.132,.141,.211)
      b.block('flame',ice,s*1.924,1.25+t*1.13,0,.073,.079,.22)
      if(!b.near)continue
      b.block('forged',night,s*1.939,1.25+t*.63,0,.109,.128,.172)
      b.block('brass',silver,s*1.939,1.25+t*.63,0,.118,.038,.183)
      b.block('brass',bronze,s*1.744,1.25+t*.978,0,.352,.081,.027,-s*t*quarter)
      b.block('brass',brass,s*1.798,1.25+t*1.028,0,.157,.157,.044,quarter)
      b.block('flame',ice,s*1.798,1.25+t*1.028,0,.085,.085,.05,quarter)
    }
    const etch=(tint,x,y,w,h,angle=0)=>b.panel('flame',tint,x,y,s*.007,w,h,1,angle*s,0,s>0?0:PI)
    const y=.84
    for(const t of sides){
      etch(0x6799bc,1.11*t,y,1.603,.015)
      etch(0x7eb4d4,t*.162,y+.162,.462,.015,-t*quarter)
      etch(0x7eb4d4,t*.162,y-.162,.462,.015,t*quarter)
      if(!b.near)continue
      etch(0x447090,t*.972,y+.086,1.436,.009)
      etch(0x447090,t*.972,y-.086,1.436,.009)
      for(const i of [0,1,2])etch(0x8bd4ef,t*(.601+i*.46),y,.054,.054,quarter)
    }
    etch(0x7bbce8,0,y,.096,.096,quarter)
  }
}
