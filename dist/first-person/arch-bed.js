import * as THREE from './lib/three.module.min.js'

const oak=0x895536, walnut=0x512f21, honey=0xb57b48, flax=0xecd6b3
const dyes=[0x41667a,0x973b2e,0x375e50,0xbf8746,0x6b3741,0x374762,0x714638]
const sides=[-1,1]

// Sleep_schedule in Black Gate uses the lift of an unmade spread itself.
// When made up, its upper surface is one lift higher. The sheet and frame
// keep their distinct native targets even though they share one model.
export const turnedDown=frame=>frame>=4&&frame<=16&&!(frame%2)
export const isBed=o=>o.shape===696||o.shape===1011||o.shape===312||o.shape===363
export const isBedroll=o=>o.shape===583||o.shape===1011&&(o.frame&31)===17
const campTop=.155, campHead=-1.185
const mattress=h=>h>=1?.835:.408
const pillowX=(w,side)=>-w*.344+side*.054
const pillowZ=(d,side)=>side*d*.421

// Sleep_schedule stores the bed's south-east tile, shifted diagonally
// for short NPCs. The 3D rig lies along local -Z from its hip pivot.
// Match the exact lift and anchor, including a turned-down spread.
export function bedSleeper(beds,o) {
  // Named bodies retain their original NPC's height after a reload.
  // The container's own frame and dimensions describe the loot sprite.
  if(!o.body&&(!o.human||(o.frame&15)!==13))return
  const height=o.body?o.liveHeight:o.h
  if(!height)return
  const delta=Math.min(0,height-4)
  const bed=beds.find(b=>b.x+delta===o.x&&b.y+delta===o.y&&
    b.z+(turnedDown(b.frame)?0:b.h)===o.z)
  if(!bed)return
  const north=bed.d>bed.w,w=Math.max(bed.w,bed.d),d=Math.min(bed.w,bed.d)
  // On doubles, use the pillow nearest the actor's native tile. This
  // also keeps the sleeper inside the Soul Cage laid over that tile.
  const camp=isBedroll(bed),side=camp||d<2.5?0:north?-.5:.5
  const length=Math.max(1.32,Math.min(2.2,height*.5))
  const along=(camp?campHead:pillowX(w,side))+length*.43,across=pillowZ(d,side)
  const x=bed.x-(bed.w-1)*.5+(north?-across:along)
  const z=bed.y-(bed.d-1)*.5+(north?along:across)
  const floor=bed.z-bed.z%5
  const y=camp?bed.z*.5+campTop+.075:floor*.5+mattress((o.z-floor)*.5)+.11
  const yaw=north?0:Math.PI/2
  const size=new THREE.Vector3(north?.78:length+.12,.51,north?length+.12:.78)
  return {x,y,z,yaw,size}
}

// Rows run across the bed. The folded sheet, braid and quilt share the
// same edges, so the braid follows every crease without an overlay.
function patch(b,finish,tint,cols,rows,sample) {
  const pos=[], uv=[], ix=[]
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
    const [x,y,z,u,v]=sample(i/cols,j/rows,i)
    pos.push(x,y,z)
    uv.push(u,v)
    if(i<cols && j<rows) {
      const a=j*(cols+1)+i, c=a+cols+1
      ix.push(a,c,a+1,a+1,c,c+1)
    }
  }
  const mesh=new THREE.BufferGeometry()
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  mesh.setIndex(ix)
  mesh.computeVertexNormals()
  b.primitive(mesh)(finish,tint,0,0,0,1,1,1)
}

function pillow(b,x,y,z,w,d,twist) {
  if(!b.near) return b.ball('linen',flax,x,y,z,w,.29,d,0,0,twist)
  const round=t=>Math.sign(t)*Math.pow(Math.abs(t),.55)
  const cos=Math.cos(twist), sin=Math.sin(twist)
  // Plump linen with a narrow welt and shallow puckering near the corners.
  const shell=(color,profile)=>patch(b,'linen',color,profile.length-1,24,(u,v,i)=>{
    const [r,h]=profile[i], a=v*2*Math.PI
    const dx=w*.5*r*round(Math.cos(a)), dz=d*.5*r*round(Math.sin(a))
    const tuck=.016*Math.cos(9*a)*r*r+.023*Math.sin(2*a)*r
    return [x+dx*cos+dz*sin,y+h+tuck,z+dz*cos-dx*sin,v*3,h]
  })
  shell(0xffebcc,[[0,.139],[.4,.156],[.77,.121],[.93,.076],[.98,.017]])
  shell(0xba915e,[[.98,.017],[1,.005],[.99,-.009],[.97,-.016]])
  shell(flax,[[.97,-.016],[.91,-.067],[.63,-.119],[0,-.136]])
}

function cover(b,w,d,top,frame) {
  // Even spread frames are unmade. Retain the same dye when the occupant
  // gets up and the engine switches back to the paired odd frame.
  const open=turnedDown(frame), dye=dyes[Math.max(0,(frame-3)>>1)%dyes.length]
  const start=w*(open?-.153:-.225), length=w*.451-start
  const drop=Math.min(.435,top*.43)
  function band(finish,color,left,right,steps) {
    patch(b,finish,color,steps,b.near?26:12,(u,v)=>{
      const t=left+(right-left)*u, side=2*v-1, edge=Math.abs(side)
      const bend=Math.max(0,(edge-.69)/.31)
      const phase=frame+side*5
      const pleat=Math.sin(26*t+phase)+.47*Math.sin(45*t-phase)
      const pull=(1-t)**3*(open?.154:.063)*Math.sin(phase*.63)
      const x=start+length*t+pull
      const skirt=d*.5-.153+.117*Math.sin(bend*Math.PI/2)+bend*.021*pleat
      const cross=edge<=.69 ? side/.69*(d*.5-.153) : Math.sign(side)*skirt
      const rumple=.019*Math.sin(phase+11*t)+.012*Math.cos(phase*2-14*t)
        +(.017+edge*.018)*pleat*(open?1:.66)
      const fold=.046*Math.sin(Math.PI*Math.min(1,t/.103))
        -.16*Math.max(0,1-t/.025)**2-.163*Math.max(0,(t-.94)/.06)**2
      const y=top+.081+fold+rumple-drop*bend**1.6
      // Sample the woven diamond border on the existing brocade atlas.
      return finish==='tapestry' ? [x,y,cross,.013+u*.09,.075+.85*v] : [x,y,cross,x,v*d*1.25]
    })
  }
  band('linen',flax,0,.103,5)
  band('linen',dye,.103,.795,b.near?19:6)
  band('tapestry',0xffefd7,.795,.884,3)
  band('linen',dye,.884,1,4)
}

function frame(b,w,d,top,paired) {
  const head=.115-w*.5, foot=w*.5-.115, depth=d*.5-.115
  const base=top*.71
  b.block('wood',walnut,0,base*.78,0,w-.25,base*.34,d-.29)
  for(const side of sides) {
    // The side rail is set in from the posts to let the folds fall clear.
    const z=side*(depth-.054)
    b.box('wood',oak,0,base*.77,z,w-.21,base*.51,.138)
    if(b.near) b.block('wood',honey,0,base*.565,z,w-.24,.033,.157)
  }
  for(const x of [head,foot]) {
    const tall=x===head, crest=tall?(paired?.835:top)+.56:top+.116
    b.box('wood',oak,x,(base*.5+crest)*.5,0,.139,crest-base*.5,d-.18)
    b.box('wood',walnut,x,crest,0,.188,.095,d-.16)
    if(b.near) {
      b.block('wood',honey,x,crest-.069,0,.16,.036,d-.19)
      const n=d>2?3:1, width=(d-.52)/n
      for(let i=0;i<n;i++) {
        const z=(i-(n-1)*.5)*width
        b.box('wood',walnut,x,crest-.263,z,.153,.302,width-.052)
        b.box('wood',honey,x,crest-.263,z,.164,.249,width-.109)
        b.block('wood',oak,x,crest-.263,z,.178,.214,width-.146)
        b.block('wood',walnut,x,crest-.263,z,.191,.129,.129,0,Math.PI/4)
        b.block('brass',0xc68e4c,x,crest-.263,z,.203,.068,.068,0,Math.PI/4)
      }
    }
    for(const side of sides) {
      const z=depth*side
      b.box('wood',walnut,x,crest*.5,z,.202,crest,.202)
      if(!b.near) continue
      b.block('wood',oak,x,.072,z,.216,.144,.216)
      b.block('wood',honey,x,crest,z,.228,.062,.228)
      const profile=[[0,.317],[.062,.295],[.102,.238],[.09,.178],[.046,.124],
        [.051,.095],[.095,.079],[.098,.052],[.081,.022]]
      patch(b,'wood',oak,profile.length-1,12,(u,v,i)=>{
        const [r,h]=profile[i], a=v*Math.PI*2
        return [x+r*Math.cos(a),crest+h,z+r*Math.sin(a),v*.65,h]
      })
    }
  }
}

const wool=0xa04731, binding=0x67302a, braid=0xe1a35b, hide=0x532c1e, brass=0xe4ae55
let winding

// The belts dent the roll. The two ends flare back out around the
// spiral of lighter lining. Keep the handle and clasps on the same face.
function rolled(b) {
  const radius=(x,a)=>.235-.039*Math.exp(-((Math.abs(x)-.52)**2)/.01145)
    +.005*Math.sin(6*a+2*x)+.003*Math.cos(11*a-3*x)
  function wrap(x0,x1,tint,n,finish='linen',extra=0) {
    patch(b,finish,tint,n,b.near?32:12,(u,v)=>{
      const a=v*Math.PI*2,x=x0+(x1-x0)*u,r=radius(x,a)+extra
      return [x,.246+r*Math.cos(a),r*Math.sin(a),x,1.5*v]
    })
  }
  wrap(-.76,.76,wool,b.near?30:12)
  if(b.near) {
    winding??=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:68},(_,i)=>{
      const a=.307*i,r=.015+.00296*i
      return new THREE.Vector3(0,r*Math.cos(a),r*Math.sin(a))
    })),96,.022,7)
    patch(b,'linen',binding,32,3,(u,v)=>{
      const x=1.52*u-.76,a=2.01+.1*v+.062*Math.cos(7*x),r=radius(x,a)+.008
      return [x,.246+r*Math.cos(a),r*Math.sin(a),x,v*.04]
    })
  }
  for(const s of sides) {
    const band=(a,c,tint)=>wrap(s===1?a:-c,s===1?c:-a,tint,1)
    band(.76,.793,braid)
    band(.793,.838,wool)
    band(.838,.88,binding)
    patch(b,'linen',binding,1,b.near?32:12,(u,v)=>{
      const a=-s*v*Math.PI*2,r=radius(.88*s,a)*u
      return [.88*s,.246+r*Math.cos(a),r*Math.sin(a),r*Math.cos(a),r*Math.sin(a)]
    })
    if(b.near)b.primitive(winding)('linen',braid,s*.88,.246,0,1,1)
    else b.ring('linen',braid,s*.881,.246,0,.359,.359,.108,0,0,Math.PI/2)
    const x=.52*s
    wrap(x-.059,x+.059,hide,4,'iron',.017)
    b.block('iron',hide,x,.262,.22,.108,.193,.031)
    for(const k of sides) {
      b.block('brass',brass,x+k*.065,.251,.237,.018,.134,.021)
      b.block('brass',k===1?brass:0xb47736,x,.251+k*.059,.237,.124,.018,.021)
    }
    b.block('brass',brass,x,.231,.252,.016,.095,.013,-.08)
    b.ball('brass',brass,x,.37,.183,.055,.055,.036)
    if(b.near)for(const k of sides)wrap(x+k*.049-.004,x+k*.049+.004,0xa76537,1,'iron',.019)
  }
  // The leather grip loops back into the rivets above both buckles.
  patch(b,'iron',hide,b.near?20:8,8,(u,v)=>{
    const t=2*u-1,a=v*Math.PI*2
    return [.52*t,.357+.085*(1-t*t)+.034*Math.cos(a),.145+.187*(1-t*t)+.014*Math.sin(a),u,v]
  })
  b.shade(0,0,0,2.83,.91)
}

// Frame 17 occupies the native bed footprint but has a single ground
// mat, no bedstead. Use the same wool, binding and stripes as the roll.
function unfurled(b) {
  b.beam('linen',binding,0,.055,0,3.32,.11,1.78)
  b.beam('linen',braid,0,.097,0,3.28,.045,1.74)
  b.beam('linen',wool,0,.121,0,3.25,.068,1.72)
  pillow(b,campHead,.234,0,.661,1.29,-.043)
  // Weave a chevron into the foot of the quilt. The stripes share
  // vertices along each pleat so the cloth shows through no gaps.
  const stripes=[[-1,-.87,wool,4],[-.87,-.84,braid,1],[-.84,.49,wool,16],
    [.49,.519,braid,1],[.519,.602,binding,1],[.602,.631,braid,1],[.631,1,wool,5]]
  function panel(left,right,tint,n) {
    for(const [start,end,dye,count] of stripes)patch(b,'linen',tint??dye,b.near?count:Math.ceil(count/2),n,(u,v)=>{
      const t=start+(end-start)*u,z=left+(right-left)*v
      const fold=Math.exp(-169*(t+.91)**2)
      const zig=tint||t<.48||t>.64?0:.058*(1-Math.abs((v*12)%2-1))
      const x=.405+1.201*t+.062*Math.cos(5*z)*(1-t)**2/4+zig
      const y=.207+.052*fold+.021*Math.cos(9*z+6*t)+.014*Math.cos(17*z-8*t)
        -Math.max(.108*Math.abs(t)**16,.091*Math.abs(z/.89)**18)
      return [x,y,z,x,z]
    })
  }
  panel(-.765,.765,null,b.near?24:12)
  for(const s of sides) {
    const band=(a,c,tint)=>panel(s===1?a:-c,s===1?c:-a,tint,2)
    band(.765,.8,braid)
    band(.8,.845,wool)
    band(.845,.89,binding)
    b.block('iron',hide,1.699,.04,s*.52,.214,.026,.111)
    b.ring('brass',brass,1.828,.041,s*.52,.116,.162,.132,0,Math.PI/2)
  }
  b.shade(0,0,0,4.71,2.51)
}

export function bed(b,o,name,w,h,d) {
  if(isBedroll(o))return o.shape===583?rolled(b):unfurled(b)
  const low=name.includes('futon'), top=mattress(h)
  if(!low) frame(b,w,d,top,o.spread!==undefined)
  const thick=low?top:top*.32
  b.beam('linen',0xe5d2b1,0,top-thick*.5,0,w-.362,thick,d-.225)
  const count=d>=2.5?2:1
  for(let i=0;i<count;i++) {
    const side=i-(count-1)*.5
    pillow(b,pillowX(w,side),top+.106,pillowZ(d,side),w*.203,(d-.48)/count,side*.17+.025)
  }
  cover(b,w,d,top,o.spread??o.frame??0)
  b.shade(0,0,0,w*1.42,d*1.48)
}
