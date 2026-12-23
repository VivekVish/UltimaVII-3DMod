import * as T from './lib/three.module.min.js'

// The four appearances progress from a single specimen to broken gravel.
// Each entry gives the centre on the floor, the two radii and the rise.
const piles=[
  [[0,0,.285,.19,.32],[-.15,.092,.115,.103,.172],[.151,-.069,.125,.125,.234]],
  [[-.122,.051,.164,.127,.198],[.149,-.088,.151,.129,.23]],
  [[-.16,-.081,.134,.115,.193],[.103,-.068,.114,.105,.153],[.155,.091,.143,.117,.162],[-.11,.135,.093,.062,.1]],
  [[-.21,-.099,.105,.072,.127],[-.047,-.144,.07,.084,.081],[.16,-.128,.131,.083,.143],
   [-.119,.001,.104,.089,.104],[.038,-.011,.099,.087,.163],[.235,.042,.067,.058,.075],
   [-.222,.123,.069,.061,.096],[-.057,.132,.093,.071,.1],[.123,.129,.095,.088,.119]]
]

const cache=new Map()
function specimen(iron,frame){
  let seed=571+frame*347+(iron?703:0)
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const xyz=[],rgb=[],uv=[]
  const base=new T.Color(iron?0xa85432:0x919398)
  function face(a,b,c){
    const light=.68+random()*.51
    for(const [x,y,z] of [a,b,c]){
      xyz.push(x,y,z)
      // Preserve the specimen's horizontal axes through world batching.
      uv.push(x,z)
      const v=light*(.34+.66*Math.min(1,y*13))
      rgb.push(v*base.r,v*base.g,v*base.b)
    }
  }
  for(const [x,z,w,d,h] of piles[frame]){
    const n=frame===3?6:10
    const start=random()*6.28, tilt=random()*.45-.225
    const top=[x-w*tilt,h,z+d*tilt],bottom=[x,0,z]
    const rings=[]
    for(let i=0;i<n;i++){
      const angle=start+Math.PI*2*(i+.33*random())/n
      const r=.77+.32*random(),dx=r*Math.sin(angle),dz=r*Math.cos(angle)
      const point=(radius,t)=>[x+w*(dx*radius-tilt*t),h*t,z+d*(dz*radius+tilt*t)]
      const crest=.59+.18*dx+random()*.19
      const edge=.81+.23*random()
      rings.push([point(.67,0),point(1,.16+.16*random()),point(edge,crest-.08),
        point(edge-.09,crest),point(.29+.31*random(),.83+.095*dx+.109*random())])
    }
    for(let i=0;i<n;i++){
      const a=rings[i],b=rings[(i+1)%n]
      face(b[0],a[0],bottom)
      for(let j=1;j<a.length;j++){
        face(a[j-1],b[j-1],a[j])
        face(a[j],b[j-1],b[j])
      }
      face(a.at(-1),b.at(-1),top)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.userData.bakedPaint=g.userData.paintedUV=true
  g.computeVertexNormals()
  return g
}

export function mineOre(b,o){
  const frame=o.frame&3,key=o.shape*4+frame
  if(!cache.has(key))cache.set(key,specimen(o.shape===916,frame))
  b.primitive(cache.get(key))('mineOre',0xffffff,0,0,0,1,1,1)
  for(const [x,z,w,d] of piles[frame])b.shade(x,0,z,w*3.1,d*3.1)
}

// One opaque finish for all the fragments. Fade fine grit and cleavages
// as they shrink below a pixel on the cave floor.
let material
export function oreMaterial(){
  if(material)return material
  material=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.2})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 specimen;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nspecimen=vec3(uv.x,position.y,uv.y);')
    shader.fragmentShader=`
      varying vec3 specimen;
      float chip(vec3 p){
        vec3 q=fract(p*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float grit(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(mix(chip(i),chip(i+vec3(1,0,0)),f.x),
                       mix(chip(i+vec3(0,1,0)),chip(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(chip(i+vec3(0,0,1)),chip(i+vec3(1,0,1)),f.x),
                       mix(chip(i+vec3(0,1,1)),chip(i+1.),f.x),f.y),f.z);
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float iron=step(diffuseColor.b*2.,diffuseColor.r);
        vec3 p=specimen;
        float detail=1.-smoothstep(.0009,.009,length(fwidth(p)));
        float body=grit(p*13.);
        float seam=grit(p*51.+.94*body);
        float fine=grit(p*209.);
        float gritMask=mix(.5,grit(p*615.),detail);
        float band=dot(p,vec3(-5.,9.,7.))+1.18*body+.39*seam+.08*fine+.03*gritMask;
        float split=abs(fract(band)-.5);
        float ridge=1.-smoothstep(.012,.052,split);
        float glint=detail*(smoothstep(.61,.89,gritMask)*smoothstep(.38,.75,fine)+.31*ridge*seam);
        float oxide=smoothstep(.36,.74,.56*body+.44*seam);
        vec3 tint=mix(vec3(.54,.63,.83),vec3(1.04,.94,.84),oxide);
        vec3 crust=mix(vec3(.36,.56,.93),vec3(1.28,1.27,.92),oxide);
        diffuseColor.rgb*=mix(tint,crust,iron)*(.29+.68*seam+.35*fine+.48*gritMask);
        diffuseColor.rgb*=1.-.82*detail*seam*(1.-smoothstep(.01,.056,abs(split-.076)));
        diffuseColor.rgb+=glint*mix(vec3(.53,.57,.63),vec3(.51,.35,.22),iron);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.37+.31*iron+.24*seam-.41*glint,.2,.86);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 u=cross(normal,dFdy(vViewPosition)),v=cross(dFdx(vViewPosition),normal);
        float det=dot(u,-dFdx(vViewPosition));
        float height=detail*(.0023*seam+.001*fine+.00039*gritMask+.00053*ridge);
        normal=normalize(normal-sign(det)*(dFdx(height)*u+dFdy(height)*v)/max(abs(det),1.e-10));
      `)
  }
  return material
}
