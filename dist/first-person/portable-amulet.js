import {BufferGeometry,Color,Float32BufferAttribute,LatheGeometry,SphereGeometry,TorusGeometry,Vector2} from './lib/three.module.min.js'

// Frames 3–6 share a gold chain and setting. The centre stone changes.
const gold=0xe9a93c,light=0xffdb81,bronze=0x98551d,half=Math.PI/2
const link=new TorusGeometry(.5,.11,6,14),bead=new SphereGeometry(.5,7,4)
const bezel=new LatheGeometry([
  [.029,.005],[.031,.001],[.061,.001],[.072,.004],[.077,.008],[.077,.015],
  [.074,.019],[.07,.02],[.067,.018],[.052,.018],[.05,.021],[.05,.029],
  [.047,.032],[.044,.032],[.043,.021],[.029,.005]
].map(([r,h])=>new Vector2(r,h)),40)

// A staggered crown and a recessed pavilion, visible through the back.
// Leave the facet normals separate so the highlights follow the viewer.
const cuts=new Map()
function gem(colour){
  if(cuts.has(colour))return cuts.get(colour)
  const points=[],paint=[]
  const face=(a,b,c,brightness,glint=0)=>{
    points.push(...a,...b,...c)
    const tint=new Color(colour).multiplyScalar(brightness).addScalar(glint).toArray()
    paint.push(...tint,...tint,...tint)
  }
  function point(i,r,y){
    const a=i*Math.PI/6
    return [r*Math.sin(a),y,r*Math.cos(a)]
  }
  for(let i=0;i<12;i++){
    const a=point(i,.046,.03),b=point(i+1,.046,.03)
    const c=point(i+.5,.034,.043),d=point(i+1.5,.034,.043)
    const e=point(i,.019,.051),f=point(i+1,.019,.051)
    face(a,b,c,[.28,1.13,.12,.62][i%4])
    face(c,b,d,[1.36,.37,.89][i%3],i===7?.21:.009)
    face(e,c,f,[1.35,.51,.99][i%3],i===7?.31:0)
    face(c,d,f,[.25,.9,.43,1.34][i%4])
    face(e,f,[0,.051,0],.63,.012)
    face(b,a,[0,.003,0],i%2?.65:.29)
  }
  const shape=new BufferGeometry()
  shape.setAttribute('position',new Float32BufferAttribute(points,3))
  shape.setAttribute('color',new Float32BufferAttribute(paint,3))
  shape.userData.bakedPaint=true
  shape.computeVertexNormals()
  cuts.set(colour,shape)
  return shape
}

export function goldAmulet(b,colour){
  const z=.156
  b.shade(0,-.021,z,.28,.3)
  if(!b.near){
    b.ring('brass',gold,0,.01,-.087,.237,.308,.047,0,half)
    b.cylinder('brass',gold,0,.015,z,.155,.03,.169)
    b.rock('polished',colour,0,.031,z,.096,.044,.105)
    return
  }
  // Neighbouring links alternate between the two planes of the chain.
  const loop=b.primitive(link),stud=b.primitive(bead)
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,dx=.11*Math.cos(a),dz=.136*Math.sin(a)
    loop('brass',i%2?gold:light,.11*Math.sin(a),.012,-.087+.136*Math.cos(a),
      .03,.019,.03,0,(i%2?half:0)+.21,Math.atan2(dz,dx))
  }
  b.ring('brass',light,0,.013,.063,.026,.044,.038,0,half)
  b.cylinder('brass',gold,0,.012,.077,.021,.035,.021,half)
  b.primitive(bezel)('brass',gold,0,0,z,1,1,1.08)
  b.ring('brass',bronze,0,.019,z,.14,.151,.018,0,half)
  b.ring('brass',light,0,.024,z,.119,.129,.026,0,half)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    stud('brass',light,.06*Math.sin(a),.021,z+.0648*Math.cos(a),.009,.009,.009)
  }
  b.primitive(gem(colour))('polished',colour,0,0,z,1,1,1.08)
}
