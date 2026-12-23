import {LatheGeometry,Vector2} from './lib/three.module.min.js'

// A section through the comb, from the old wax against the cave wall to
// the soft lip of a new cell. The lip rolls back inside. Separate liquid
// surfaces can sit at any depth behind it, including just over the sill.
function profile(points,sides=6){
  return new LatheGeometry(points.map(([r,t])=>new Vector2(r,t)),sides)
}
const rim=profile([[1,0],[1,.78],[.957,.957],[.89,1],[.819,.964],[.785,.78],[.745,0]])
const torn=rim.clone()
const p=torn.attributes.position
for(let i=0;i<p.count;i++) {
  const notch=Math.max(0,p.getX(i))*(.7-.28*p.getZ(i))
  p.setY(i,p.getY(i)*(1-.68*notch))
  p.setZ(i,p.getZ(i)*(1+.26*notch))
}
torn.computeVertexNormals()
const brokenEdges=Array.from({length:6},(_,i)=>torn.clone().rotateY(i*Math.PI/3))
const drip=profile([[0,-1],[.88,-.965],[1,-.9],[.46,-.797],[.3,-.69],[.29,-.36],
  [.42,-.19],[1.25,-.09],[1.62,-.034],[1.22,.02],[0,.036]],9)
const seal=profile([[.867,0],[.867,.58],[.701,.78],[.393,.955],[0,1]])
// Project the grain across each wax cap, avoiding pinching at its centre.
for(let i=0;i<seal.attributes.position.count;i++){
  const {position,uv}=seal.attributes
  const x=position.getX(i),z=position.getZ(i)
  uv.setXY(i,x+1,z+1)
  position.setY(i,position.getY(i)*(1+.095*Math.sin(6*x-4*z)))
}
seal.computeVertexNormals()
const nectar=profile([[.809,0],[.809,1],[.678,.94],[0,.91]])
const distant=profile([[1,0],[1,.89],[.899,1],[0,.98]])
const wax=[0xaf5514,0xe99a24,0xe8a13f,0xffc468,0xd57f24]
const caps=[0xecad61,0xf0bf6d,0xffdc92,0xda9025]
const amber=[0x7f3008,0x973909,0xb65308,0xdd7306]
const {PI,sin,cos}=Math

// Shape 772 is a small broken section of the wall. Keep the same
// bright rims and wet menisci on the floor and in the rotating preview.
export function cutHoneycomb(b){
  const cell=b.primitive(b.near?rim:distant),cap=b.primitive(seal),fill=b.primitive(nectar)
  const breakaway=b.primitive(brokenEdges[3])
  b.shade(0,0,0,.82,.66)
  b.ball('polished',0xc65505,-.062,.018,.056,.45,.036,.28)
  b.ball('polished',0xe58608,-.195,.013,.173,.073,.025,.059)
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    if(Math.abs(i+j)>2||i===-2&&j===2||i===2&&j===-1)continue
    const x=.089*(i+j*.5),z=.077*j,h=.112+.016*sin(2*i-j)-.013*j
    const n=(i-2*j+9)%4,r=.052
    const torn=b.near&&i===-2&&j===1
    const tube=torn?breakaway:cell
    tube('polished',[0xffd873,0xf3a328,0xffc842,0xffe696][n],x,0,z,r,h,r)
    if(!b.near)continue
    if(!n&&!torn){
      cap('polished',0xffe7af,x,h-.019,z,r,.033,r)
    }else{
      const level=h*(torn?.61:.92+.05*cos(i-j))
      fill('polished',n===1?0xe57303:0xc95007,x,0,z,r,level,r)
      b.ball('polished',0xffedac,x+.016,level*.933,z-.015,.021,.004,.008,-.34)
    }
  }
  if(!b.near)return
  b.ball('polished',0xf89b17,-.165,.044,.081,.044,.067,.051)
  b.ball('polished',0xffe6a3,-.184,.044,.086,.005,.023,.01)
  b.ball('polished',0xffd474,-.209,.023,.179,.021,.004,.01)
}

export function honeycomb(b,o,h){
  // These single-tile wall inserts all have frame 0. The short western
  // gallery has the only north-south pair on the supplied cave map.
  const vertical=o.x===195&&(o.y===478||o.y===479)
  const yaw=vertical?-PI/2:0
  b.origin(o.x,o.z*.5,o.y,yaw)
  const cell=b.primitive(b.near?rim:distant)
  const cap=b.primitive(seal),fill=b.primitive(nectar)
  const broken=brokenEdges.map(b.primitive),ooze=b.primitive(drip)
  b.shade(0,0,0,2.2,2.5)
  b.box('stone',0x87664a,0,h/2,0,1,h,.606)
  b.box('stone',0x78604c,0,.107,0,1,.214,.886)
  b.box('stone',0x957b60,0,h-.068,0,1,.136,.812)
  for(let side=0;side<2;side++){
    b.origin(o.x,o.z*.5,o.y,yaw+side*PI)
    const seed=o.x*71+o.y*255+side*19
    let s=seed
    const random=()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296
    const pick=list=>list[Math.floor(random()*list.length)]
    const rows=b.near?16:10,r=(h-.41)/(1.5*rows+.5),pitch=r*Math.sqrt(3)
    const width=b.near?3:2
    // Vary the surface in broad patches so adjacent cells share a crest.
    // Thin the lower fringe where wax has torn away from the wall.
    for(let j=0;j<rows;j++){
      const y=.212+r+1.5*r*j
      const wave=.024*sin(y*5+seed)
      for(let i=-width;i<width;i++){
        const x=pitch*(i+(j%2)*.5)+.013*cos(y*6+seed)
        if(Math.abs(x)+pitch*.5>.5)continue
        const taper=Math.abs(x-.085*sin(seed+y*4))/.48
        const t=y/h
        const edge=taper+.2*cos(9*t+seed)+Math.max(0,.51-t)*1.66+random()*.235
        if(edge>1.13||t<.18&&random()<.17)continue
        const capped=cos(seed+1.7*x+y*4.66)*.29+random()<.32
        const damaged=b.near&&edge>.8&&random()<.48
        const full=damaged?.15:random()
        const depth=.114+wave-.04*taper+.031*random()
        const base=.296,front=base+depth
        const tube=damaged?pick(broken):cell
        tube('iron',pick(wax),x,y,base,r*1.02,depth,r*1.02,0,PI/2)
        if(!b.near)continue
        if(capped&&!damaged){
          cap('plaster',pick(caps),x,y,front-.016,r,.021+random()*.014,r,0,PI/2)
          continue
        }
        const level=full>.84?.958:.202+.75*full
        const top=base+level*depth
        fill('polished',full<.2?0x451a09:pick(amber),x,y,base,r,depth*level,r,0,PI/2)
        if(full<.68)continue
        b.ball('polished',0xf8af40,x+.022+.008*sin(seed+i),y+.024+.01*cos(j),
          top-.002,.009+.008*full,.007,.008,-.35)
        if(full<.84)continue
        const drop=x+.021*(random()-.5)
        const z=front+.008
        b.ball('polished',0xe87d04,drop,y-.052,z,.061,.028,.032)
        if(full<.922||y<.42)continue
        const length=.098+.178*random()
        ooze('polished',0xe37a08,drop,y-.059,z+.007,.014,length,.013)
        b.ball('caseGlass',0xffeaba,drop,y-.059-.91*length,z+.007,.03,.22*length,.029)
        b.ball('polished',0xffde96,drop+.004,y-.059-.887*length,z+.019,.009,.059*length,.006)
      }
    }
  }
}
