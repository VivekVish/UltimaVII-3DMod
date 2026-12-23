import * as THREE from './lib/three.module.min.js'

const oak=0x895536, walnut=0x512f21, honey=0xb57b48, flax=0xecd6b3
const dyes=[0x41667a,0x973b2e,0x375e50,0xbf8746,0x6b3741,0x374762,0x714638]
const sides=[-1,1]

// Sleep_schedule in Black Gate uses the lift of an unmade spread itself.
// When made up, its upper surface is one lift higher. The sheet and frame
// keep their distinct native targets even though they share one model.
export const turnedDown=frame=>frame>=4&&frame<=16&&!(frame%2)
export const isBed=o=>o.shape===696||o.shape===1011||o.shape===312||o.shape===363
const mattress=h=>h>=1?.835:.408
const pillowX=(w,side)=>-w*.344+side*.054
const pillowZ=(d,side)=>side*d*.421

// Sleep_schedule stores the bed's south-east tile, shifted diagonally
// for short NPCs. The 3D rig lies along local -Z from its hip pivot.
// Match the exact lift and anchor, including a turned-down spread.
export function bedSleeper(beds,o) {
  if(!o.human||(o.frame&15)!==13)return
  const delta=Math.min(0,o.h-4)
  const bed=beds.find(b=>b.x+delta===o.x&&b.y+delta===o.y&&
    b.z+(turnedDown(b.frame)?0:b.h)===o.z)
  if(!bed)return
  const north=bed.d>bed.w,w=Math.max(bed.w,bed.d),d=Math.min(bed.w,bed.d)
  // On doubles, use the pillow nearest the actor's native tile. This
  // also keeps the sleeper inside the Soul Cage laid over that tile.
  const side=d<2.5?0:north?-.5:.5
  const length=Math.max(1.32,Math.min(2.2,o.h*.5))
  const along=pillowX(w,side)+length*.43,across=pillowZ(d,side)
  const x=bed.x-(bed.w-1)*.5+(north?-across:along)
  const z=bed.y-(bed.d-1)*.5+(north?along:across)
  const floor=bed.z-bed.z%5
  const y=floor*.5+mattress((o.z-floor)*.5)+.11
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

export function bed(b,o,name,w,h,d) {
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
