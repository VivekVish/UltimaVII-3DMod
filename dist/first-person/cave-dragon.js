import * as T from 'three'
import {clothTime,materials} from './arch-materials.js'

const {PI,cos,sin,abs,min,max,hypot}=Math
// A pocket in the volcanic rock above the open fighting floor. This
// drives the real roof and its deposits, including across chunk edges.
export function dragonVault(x,z){
  if(x<2831||x>2861||z<2724||z>2760)return 0
  const a=(x-2846)/15,b=(z-2742)/18
  return 4.32*max(0,1-a*a-b*b)**2
}

// Anchor each fan in an exposed rock face, with the spill facing in.
// The hoard at the east end and the remains north of the fighting
// floor are real objects. Don't put decoration on top of either.
const seams=[
  [2843,2763,-1,0,2,.3],[2844,2756,-1,0,3,.88],
  [2835,2744,1,0,5,.95],[2848,2750,0,-1,2,1],
  [2860,2750,-1,0,3,.5],[2854,2761,0,-1,1,.87],
  [2861,2743,-1,0,3,1],[2861,2726,-1,0,3,.27],
  [2842,2722,0,1,3,.58]
]

// One rock batch. The surface attribute holds the heat of a fissure
// and the sheen of its fractured crust. Keep the grain in world space.
let rock
function basalt(noise){
  if(rock)return rock
  rock=materials().basalt.clone()
  rock.side=T.DoubleSide
  rock.customProgramCacheKey=()=>'dragon-vault'
  rock.onBeforeCompile=s=>{
    const vars='varying vec3 basaltPoint;varying vec2 basaltSurface;\n'
    s.uniforms.bed={value:noise}
    s.uniforms.clock=clothTime
    s.vertexShader=vars+'attribute vec2 surface;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbasaltPoint=position;basaltSurface=surface;')
    s.fragmentShader=vars+'uniform sampler2D bed;uniform float clock;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 facet=vec2(basaltPoint.x+.72*basaltPoint.z,basaltPoint.y-.16*basaltPoint.x+.14*basaltPoint.z);
        vec4 splinter=texture2D(bed,facet*.63);
        float fleck=texture2D(bed,facet*1.42).b;
        float crust=texture2D(bed,facet*.17).b;
        float lines=sin(facet.y*28.+crust*7.5+fleck*2.8);
        float shine=smoothstep(.8,1.,lines);
        diffuseColor.rgb*=1.21+1.54*fleck+1.78*crust+shine*.35;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.91-.46*basaltSurface.y-.22*crust+.28*fleck,.23,.97);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float pulse=.85+.09*sin(clock*1.63+facet.x*5.)+.06*cos(clock*4.7+facet.y*.98);
        float band=basaltSurface.x*pulse;
        float fracture=abs(.46-abs(crust-.45)*1.34-.29*fleck-.37*splinter.b);
        float line=1.-smoothstep(.002,.042+.033*fleck,fracture);
        float heat=band*(.06+line*(.35+1.53*fleck)+.14*splinter.a);
        totalEmissiveRadiance+=vec3(1.8,.14+.18*heat,.013+.024*heat)*heat;
      `)
  }
  return rock
}

// Small updrafts of embers, brightest just as they break from the rock.
// Let the scene depth buffer keep them behind creatures and doors.
let sparks
function cinders(parent,vents,seed){
  if(!vents.length||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
  if(!sparks)sparks=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{clock:clothTime},
    vertexShader:`
      attribute vec3 drift;
      uniform float clock;
      varying float pulse;
      void main(){
        float age=fract(clock*drift.y+drift.x);
        float phase=drift.x*133.+age*5.;
        vec3 p=position;
        p.y+=age*(1.1+drift.z*1.97);
        p.xz+=vec2(sin(phase),cos(phase*1.36))*(.048+age*.32);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float d=max(.1,-view.z);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((22.+drift.z*46.)/d,2.,29.);
        pulse=smoothstep(0.,.12,age)*(1.-smoothstep(.34,1.,age));
        pulse*=smoothstep(.56,2.,d)*(1.-smoothstep(10.,22.,d));
      }`,
    fragmentShader:`
      varying float pulse;
      void main(){
        vec2 offset=2.*gl_PointCoord-1.;
        float r=dot(offset,offset);
        float core=1.-smoothstep(.01,.12,r+offset.x*offset.x);
        float halo=max(0.,1.-r);
        gl_FragColor=vec4(vec3(1.,.28+.48*core,.08+.23*core),pulse*(core+.23*halo*halo));
      }`
  })
  const pos=[],drift=[]
  for(const [x,h,z,r] of vents){
    const random=seed(Math.floor(x*19),Math.floor(z*13))
    for(let i=0;i<22;i++){
      pos.push(x+(random()-.5)*r,h+random()*.48,z+(random()-.5)*r)
      drift.push(random(),.25+random()*.23,random())
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('drift',new T.Float32BufferAttribute(drift,3))
  g.computeBoundingSphere()
  g.boundingSphere.radius+=3.3
  parent.add(new T.Points(g,sparks))
}

export function dragonGrotto(parent,{state,compact,walls,covered,occupied,key,height,noise,seed}){
  if(!state?.dungeon||state.map!==0||state.x<2800||state.x>2894||state.y<2689||state.y>2795)return
  const p=[],colors=[],uv=[],surface=[],indices=[],lights=[],vents=[]
  const tint=new T.Color()
  function vertex(x,y,z,color,shade,heat,polish,u){
    tint.setHex(color)
    p.push(x,y,z)
    colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
    uv.push(u,(y+.16*z-.12*x)*.45)
    surface.push(heat,polish)
  }
  // Individual courses end in an irregular bevel with a broken core.
  // Each edge is split to give the columns hard facets.
  function shaft(rng,center,rx,rz,base,rise,heat,drift){
    const n=compact?5:7,phase=rng()*PI,lean=(rng()-.5)*rx*.9
    const color=rng()<.34?0xb89f8c:0x918f9e
    const faces=Array.from({length:n},(_,i)=>{
      const a=i*2*PI/n+phase,r=.76+.39*rng()
      return [r*cos(a),r*sin(a),.57+.6*rng(),.72+.28*rng(),rng()]
    })
    const seam=.25+.42*rng(),gap=.15
    const top=rise<0?.31:.76
    const rings=[[0,1.12,0],[seam-gap,1.05,heat*.13],[seam,.96,heat],[seam+gap,.9,heat*.06],
      [.875,top+.13,0],[.97,top,.07*heat],[1,.01,.024*heat]]
    let previous
    for(const [t,w,h] of rings){
      const start=p.length/3
      for(let i=0;i<n;i++){
        // Wrap the rock texture around each shaft. A single planar
        // projection smears the grain along nearly edge-on facets.
        const scale=PI*(rx+rz)*.37/n
        for(let edge=0;edge<=1;edge++){
          const [a,b,,tilt]=faces[(i+edge)%n]
          const q=t*(1+(tilt-1)*min(1,t*4))
          const ripple=1+.132*sin(7*t+6*a-2*b)
          const [x,z]=center(a*rx*w*ripple+lean*q,b*rz*w*ripple+drift*q)
          const y=base+q*rise,shade=faces[i][2]*(.51+.58*t)
          const pulse=h*(faces[i][4]<.21?.16:1)
          vertex(x,y,z,color,shade,pulse,.92,phase+(i+edge)*scale*max(.55,w))
          if(previous!=null&&edge){
            const l=previous+i*2,u=start+i*2
            indices.push(l,u,l+1,l+1,u,u+1)
          }
        }
      }
      previous=start
    }
  }

  for(const [x,z,nx,nz,extent,power] of seams){
    const range=max(abs(x-state.x),abs(z-state.y))
    if(range>29)continue
    const clear=i=>{
      const a=x+nz*i,b=z-nx*i,wall=key(a,b),tile=key(a+nx,b+nz)
      return walls.has(wall)&&covered.has(wall)&&covered.has(tile)&&!walls.has(tile)&&!occupied.has(tile)
    }
    if(!clear(0)||!clear(1)||!clear(-1))continue
    const rng=seed(x+nx,z+nz)
    const world=(u,d)=>[x+nz*u+nx*d,z-nx*u+nz*d]
    for(let i=-extent;i<=extent;i++){
      if(!clear(i))continue
      const r=.32+.09*rng()
      const u=i+.06*(rng()-.5)
      const left=i-(clear(i-1)?1.1:.477),right=i+(clear(i+1)?1.1:.477)
      const along=a=>max(left,min(right,u+a))
      const center=(a,b)=>world(along(a),min(.874,.4+b))
      const [cx,cz]=world(u,.48),roof=height(cx,cz)
      const scale=1-abs(i)/(extent+1)
      const h=roof*(.16+.61*scale+.45*rng())
      shaft(rng,center,r*1.57,r*1.31,-.18,h,power*(.42+1.35*rng()),.21)
      shaft(rng,center,r*1.28,r*1.24,roof+.67,-min(roof-2.01,roof*(.25+.38*rng())),.24*power,.285)
      for(let k=-1;k<=1;k++){
        const edge=(a,b)=>world(along(k*.28+a),min(.903,.69+b))
        shaft(rng,edge,.147+rng()*.125,.204,-.062,.074+rng()**2*.53,power*rng()*2,.03)
      }
    }
    const v=new T.Vector3(x+1.57*nx,1.18,z+1.57*nz)
    v.firePower=power*11
    lights.push(v)
    if(power>.4)vents.push([v.x,.12,v.z,1.77])
  }

  // Broken flutes in the vault above the dragon. Keep the underside
  // higher than the original five lifts and the chase camera.
  for(const [x,z,count] of [[2840,2754,17],[2845,2746,18],[2838,2741,19],[2844,2738,28],
    [2850,2739,22],[2857,2746,24],[2854,2752,16],[2856,2731,14]]){
    const range=hypot(state.x-x,state.y-z)
    if(range>30)continue
    const rng=seed(x,z)
    for(let i=0;i<count;i++){
      const a=i*2.4,r=Math.sqrt(i)*.69
      const cx=x+cos(a)*r,cz=z+sin(a)*r*.56
      if(!covered.has(key(Math.round(cx),Math.round(cz))))continue
      const roof=height(cx,cz),radius=.31+rng()*.51
      const reach=max(0,(roof-3.06)*(.48+.48*rng())*(1-i/count*.53))
      const center=(u,v)=>[cx+u,cz+v]
      shaft(rng,center,radius,radius,roof+.81,-(.81+reach),rng()**2*1.85,.12)
    }
    if((x===2854||x===2845||x===2844)&&covered.has(key(x,z))){
      const glow=new T.Vector3(x,x===2854?2.94:3.41,z)
      glow.firePower=x===2854?21:32
      lights.push(glow)
      vents.push([x,1.66,z,3.47])
    }
  }
  if(!p.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('surface',new T.Float32BufferAttribute(surface,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,basalt(noise))
  mesh.name='Dragon vault'
  parent.add(mesh)
  if(!compact)cinders(mesh,vents,seed)
  return lights
}
