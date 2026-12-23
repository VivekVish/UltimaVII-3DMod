import * as T from './lib/three.module.min.js'
import {construction,batchGeometry} from './arch-geometry.js'

// The two small museum exhibits are one tile wide and three lifts tall.
// Model them upright about the optical centre. Their mount starts just
// above the floor stand. In the pack and on a table they can lie flat.
const half=Math.PI/2,scale=.362/.377,axis=1.115
const brass=0xd2903f,gilt=0xffdd8f,bronze=0x955424,shadow=0x45261c
const walnut=0x723d29,burl=0xaa6132
const models=[]

// Sweep a section through a complete turn. Carry the optic's local
// coordinates through architecture batching in its unused paint channel.
function turning(rows,n,glass=false){
  const g=new T.BufferGeometry(),p=[],tint=[],index=[]
  const colour=new T.Color()
  for(const [r,z,tone] of rows){
    if(!glass)colour.set(tone)
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n,x=r*Math.cos(a),y=r*Math.sin(a)
      const i=p.length/3,m=j===n-1?i+1-n:i+1
      p.push(x,y,z)
      if(glass)tint.push(x/.298,y/.298,tone)
      else {
        const wear=.94+.04*Math.cos(5*a)+.03*Math.sin(7*a+12*z)
        tint.push(colour.r*wear,colour.g*wear,colour.b*wear)
      }
      if(i>=n)index.push(i-n,m-n,i,i,m-n,m)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.userData.bakedPaint=true
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Gilt wire laid into the two faces of the enamel channel. The rounded
// Britannian weave and the angular Gargoyle lozenges are readable by
// silhouette even with all colour removed.
function inlay(violet){
  const g=new T.BufferGeometry(),p=[],tint=[],index=[],colour=new T.Color()
  function point(a,r,z,tone){
    p.push(scale*r*Math.cos(a),r*Math.sin(a),z)
    colour.set(tone)
    tint.push(colour.r,colour.g,colour.b)
    return p.length/3-1
  }
  for(const face of [-1,1]){
    function triangle(i,j,k){
      if(face>0)index.push(i,j,k)
      else index.push(i,k,j)
    }
    for(const sign of [-1,1]){
      const n=violet?96:192
      for(let i=0;i<=n;i++){
        const a=2*Math.PI*i/n
        const curve=violet?2*Math.asin(Math.sin(12*a))/Math.PI:Math.sin(8*a)
        const r=.331+sign*.0105*curve,z=.067+sign*.001
        const j=point(a,r-.0024,face*z,brass)
        point(a,r+.0024,face*z,sign>0?gilt:0xfff2c5)
        if(i){
          triangle(j-2,j-1,j)
          triangle(j,j-1,j+1)
        }
      }
    }
    // Each alternating cell holds a tiny cut stone, the four compass
    // points project through the wire and into the bright lip.
    const cells=violet?24:16
    for(let i=0;i<cells;i++){
      const large=i%(cells/4)===0,a=i*2*Math.PI/cells
      const r=.331,h=large?.029:.008,w=large?.058:.025
      const j=point(a,r-h,face*.072,bronze)
      point(a-w,r,face*.071,brass)
      point(a,r+h,face*.072,gilt)
      point(a+w,r,face*.071,brass)
      point(a,r,face*.078,large?(violet?0xffb2e3:0xabe0ff):0xfffbc0)
      for(let k=0;k<4;k++)triangle(j+k,j+(k+1)%4,j+4)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.userData.bakedPaint=true
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function body(violet,near){
  const key=2*Number(violet)+Number(near)
  if(models[key])return models[key]
  const n=near?72:24,enamel=violet?0x571c50:0x1e325e
  const band=[[.293,-.065,bronze],[.296,-.071,gilt],[.31,-.069,brass],
    [.314,-.063,shadow],[.316,-.065,enamel],[.347,-.065,enamel],[.35,-.063,shadow],
    [.354,-.07,brass],[.364,-.071,gilt],
    [.377,-.059,bronze],[.377,-.036,brass],[.373,-.029,shadow],
    [.373,-.016,bronze],[.377,-.01,brass],[.377,-.005,gilt],
    [.373,0,shadow],[.377,.005,gilt],[.377,.01,brass],[.373,.016,shadow],
    [.373,.029,bronze],[.377,.036,gilt],[.377,.059,bronze],[.364,.071,gilt],
    [.354,.07,brass],[.35,.063,shadow],[.347,.065,enamel],[.316,.065,enamel],
    [.312,.063,shadow],[.308,.071,gilt],[.296,.071,brass],[.293,.064,bronze],
    [.293,-.065,shadow]]
  const rim=turning(band,n).scale(scale,1,1)
  const handle=turning([[.001,.348,shadow],[.054,.351,bronze],[.065,.38,brass],
    [.067,.391,gilt],[.061,.398,brass],[.051,.4,shadow],[.055,.413,gilt],
    [.05,.421,bronze],[.046,.422,shadow],[.046,.431,burl],[.041,.452,walnut],
    [.044,.456,bronze],[.044,.462,gilt],[.04,.464,shadow],[.038,.467,walnut],
    [.04,.495,burl],[.04,.498,shadow],[.045,.501,gilt],[.045,.507,bronze],
    [.042,.51,shadow],[.045,.522,burl],[.051,.544,shadow],[.06,.548,brass],
    [.062,.554,gilt],[.057,.562,bronze],[.067,.57,brass],[.066,.577,gilt],
    [.055,.593,bronze],[.03,.605,brass],[.001,.605,shadow]],near?20:10).rotateX(half)
  // The small lower highlight of the blue frame and the high one on
  // the violet frame read as opposite curvatures under the same light.
  const rings=near?14:6,profile=[]
  for(const side of [-1,1])for(let i=0;i<=rings;i++){
    const u=side<0?i/rings:1-i/rings
    const thickness=violet?.079-.052*u*u:.018+.044*u*u
    profile.push([.298*u,side*thickness,Number(violet)])
  }
  const glass=turning(profile,n,true).scale(scale,1,1)
  const metal=near?[rim,handle,inlay(violet)]:[rim,handle]
  return models[key]={metal,glass}
}

function mount(b,violet,y,z,pitch=0,yaw=0){
  const {metal,glass}=body(violet,b.near)
  for(const g of metal)b.primitive(g)('brass',0xffffff,0,y,z,1,1,1,0,pitch,yaw)
  b.primitive(glass)('museumLens',0xffffff,0,y,z,1,1,1,0,pitch,yaw)
}

export function displayLens(b,frame){
  mount(b,frame===1,axis,0)
}

// A lens placed by either of 06F8's two triggers faces across the
// room, between a torch and the Dark Core. Never move its anchor.
export function ritualLensYaw(o){
  if(o?.z===0&&Math.abs(o.y-1514)<=1){
    if(Math.abs(o.x-2212)<=1)return half
    if(Math.abs(o.x-2219)<=1)return -half
  }
  return 0
}

export function lens(b,violet,o){
  const yaw=ritualLensYaw(o)
  if(yaw){
    b.shade(0,0,0,.84,.84)
    b.tower('brass',bronze,0,.037,0,.56,.074,.56)
    b.tower('brass',gilt,0,.081,0,.51,.014,.51)
    b.tower('brass',shadow,0,.11,0,.441,.044,.441)
    b.spire('brass',bronze,0,.221,0,.41,.19,.41)
    b.cylinder('brass',brass,0,.357,0,.142,.292,.142)
    for(const h of [.244,.281,.443,.487])
      b.cylinder('brass',gilt,0,h,0,.196,.033,.196)
    mount(b,violet,axis,0,0,yaw)
    return
  }
  b.shade(0,0,0,1.1,1.25)
  mount(b,violet,.079,-.118,-half)
}

// Each wrist gets its own transform. The two small meshes and the
// optical shader are shared across previews, party members and saves.
const handModels=[]
export function heldLens(frame,materials){
  if(!handModels[frame]){
    const b=construction(),model=new T.Group()
    b.origin(0,0,0)
    mount(b,frame===1,.492,0)
    for(const batch of b.finish()){
      const mesh=new T.Mesh(batchGeometry(batch),materials[batch.finish])
      mesh.receiveShadow=mesh.castShadow=!mesh.material.transparent
      model.add(mesh)
    }
    model.scale.setScalar(.421)
    model.name='Readied lens'
    model.userData={shape:726,frame}
    handModels[frame]=model
  }
  return handModels[frame].clone()
}
