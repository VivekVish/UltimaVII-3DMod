import * as T from 'three'
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js'

const {PI,sin,cos,pow}=Math
const {damp,clamp}=T.MathUtils

// Shape 382 also appears on the generic female outfit list. The small
// hovering figure and her love dust belong specifically to Kissme.
export const isKissme=o=>o.npc===151&&o.shape===382&&!o.remains

// Each shoulder has a long pointed leading wing and a rounded lower
// lobe. The membrane bows along the trailing edge on the return stroke.
function wing(k,lower,material){
  const rows=32,cols=14
  const geometry=new T.PlaneGeometry(1,1,cols,rows)
  const {position,uv}=geometry.attributes
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const index=i*(cols+1)+j,u=i/rows,v=j/cols
    const scallop=1-.026*(1+cos(u*32))*pow(v,3)
    const span=lower?1.07:1.51
    const width=(lower?.564:.58)*pow(sin(PI*u),lower?.71:.87)*(.43+.98*u)
    const y=width*(.49-v)*scallop+(lower?.11:-.12)*sin(u*PI)
    const x=span*u-(lower?.17:.06)*v*sin(u*PI)
    position.setXYZ(index,k*x,y,-.143*u*u+.096*sin(v*PI)*sin(u*PI))
    uv.setXY(index,u,v)
  }
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,material)
  // The dialogue lens reads the opaque depth buffer. Draw these last and
  // retain their depth so that a mountain behind her does not blur the veins.
  mesh.renderOrder=5
  mesh.name=lower?'Hindwing':'Forewing'
  return mesh
}

function silk(){
  const beat={value:0}
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,depthWrite:true,
    roughness:.34,metalness:.12,forceSinglePass:true})
  material.onBeforeCompile=s=>{
    s.uniforms.flutter=beat
    s.vertexShader='uniform float flutter;varying vec2 span;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      span=uv;
      transformed.z+=flutter*uv.x*(.09*uv.x+.23*uv.y*sin(uv.x*3.14159265));
      transformed.y+=flutter*.071*uv.x*uv.x;
    `)
    s.fragmentShader='varying vec2 span;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=span.x,v=span.y;
      float width=max(.0025,fwidth(v)*.87);
      float rim=1.-smoothstep(.035,.06+width,min(v,1.-v)*sin(u*3.14159265));
      float stem=.24+.1*cos(u*4.8);
      float mainVein=1.-smoothstep(.003,.015+width,abs(v-stem));
      float cells=5.3*u-1.45*v+.13*sin(v*4.8+u*5.3);
      float branch=abs(fract(cells)-.5);
      float trace=(1.-smoothstep(.003,.018+width,branch))*smoothstep(stem-.04,stem+.01,v);
      float arc=.64+.068*sin(u*17.)+.034*cos(cells*6.283);
      float vein=max(max(trace,mainVein),1.-smoothstep(.004,.011+width,abs(v-arc)));
      float edge=max(vein*.86,rim);
      float eyelet=1.-smoothstep(.07,.15+width,length(vec2(branch*.67,(v-.834)*1.44)));
      float angle=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      float shine=.5+.5*cos(angle*12.+u*7.-v*4.);
      vec3 pearl=mix(vec3(.28,.24,.63),vec3(.48,.72,1.),shine);
      diffuseColor.rgb=mix(pearl,vec3(.029,.023,.074),edge);
      diffuseColor.a=.48+.41*edge+.09*shine;
      totalEmissiveRadiance+=.155*pearl*(1.-edge)+vec3(.68,.65,1.)*eyelet;
    `)
  }
  return {material,beat}
}

// A few grains catch the light as they leave her hands and fall away.
// Unlike a point light they don't change the island's daylight or fog.
function dust(actor){
  const n=48,xyz=[]
  for(let i=0;i<n;i++)xyz.push(i%2?1:-1,i/n,sin(i*58.19))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const phase={value:new T.Vector4()}
  const palms=[new T.Vector3(),new T.Vector3()]
  const material=new T.ShaderMaterial({
    uniforms:{phase,palms:{value:palms}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec4 phase;
      uniform vec3 palms[2];
      varying float shimmer;
      void main(){
        float a=position.z;
        float t=fract(position.y+phase.x*(.68+.09*a));
        vec3 palm=position.x<0.?palms[0]:palms[1];
        vec3 p=mix(palm,vec3(position.x*.213,phase.y+.37,.063),smoothstep(0.,.77,t));
        p+=vec3(.071*a*sqrt(t)+.084*t*sin(7.*t+a),-.49*t*t-.174*t,.101*a*sqrt(t)-.25*t*phase.w);
        shimmer=(.45+.55*phase.z)*sin(t*3.14159)*(.58+.42*cos(a*13.+phase.x*9.));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((2.1+6.1*shimmer)/max(.53,-eye.z),1.,10.);
      }`,
    fragmentShader:`
      varying float shimmer;
      void main(){
        float d=length(gl_PointCoord-.5);
        float glow=1.-smoothstep(.02,.49,d);
        gl_FragColor=vec4(1.,.8,.39,glow*shimmer);
      }`
  })
  const points=new T.Points(g,material)
  points.renderOrder=6
  points.name='Love dust'
  points.frustumCulled=false
  actor.add(points)
  return {points,phase,palms,dispose(){g.dispose();material.dispose()}}
}

// A spray of pale blue flowers like the one beside her hair in portrait
// 151. The circlet moves as a single accessory on the existing head bone.
function wreath(head){
  const parts=[]
  function part(g,color){
    const c=new T.Color(color),count=g.attributes.position.count
    const tint=new T.BufferAttribute(new Float32Array(count*3),3)
    for(let i=0;i<count;i++)tint.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('color',tint)
    parts.push(g)
  }
  function stem(a){
    return new T.Vector3(.101*sin(a),.837+.019*cos(a),.007+.114*cos(a))
  }
  const curve=new T.CatmullRomCurve3(Array.from({length:40},(_,i)=>stem(i*PI/20)),true)
  part(new T.TubeGeometry(curve,64,.0045,6,true),0xb47732)
  function bud(a,angle,radius,reach,lift,out,color){
    const g=new T.SphereGeometry(1,9,5)
    g.scale(radius,reach,radius*.57).translate(0,reach*.75,0).rotateZ(angle)
    g.translate(0,lift,out).rotateY(a)
    const p=stem(a)
    part(g.translate(p.x,p.y,p.z),color)
  }
  for(let i=0;i<24;i++){
    const a=i*PI/12
    bud(a,-.98,.007,.021,0,.002,i%2?0x67783b:0x849050)
    bud(a,-1.87,.005,.013,0,.003,0xae9a46)
  }
  for(const [a,r,lift] of [[-1.38,.011,.013],[-.78,.016,.006],[-.34,.009,0],[1.09,.012,.01],[1.48,.009,.006]]){
    for(let i=0;i<6;i++)bud(a,i*PI/3,r*.58,r,lift,.01,i%2?0xb09ae2:0xd0cef5)
    bud(a,0,r*.52,r*.52,lift-.003,.019,0xffcd6a)
  }
  const ring=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.54}))
  ring.name='Wildflower circlet'
  ring.position.sub(head.pivot)
  head.add(ring)
  return ring
}

export function faerieFlight(actor,skin,trunk,sides,head){
  const {material,beat}=silk(),wings=[]
  const circlet=wreath(head)
  const particles=dust(actor),scale=.426
  skin.scale.multiplyScalar(scale)
  const base=skin.position.y*scale
  for(const k of [-1,1])for(const lower of [false,true]){
    const mesh=wing(k,lower,material)
    mesh.position.set(k*.089,lower?.293:.417,-.138).sub(trunk.pivot)
    trunk.add(mesh)
    wings.push({mesh,k,lower})
  }
  let last,pace=0,focus=0,flight=1
  return {
    pose(t,walking,framed,speaking,down,eyes){
      const dt=clamp(t-(last??t),0,.12)
      if(last===undefined&&down)flight=0
      last=t
      pace=damp(pace,walking?1:0,8,dt)
      focus=damp(focus,framed?1:0,7,dt)
      flight=damp(flight,down?0:1,10,dt)
      const flutter=t*24.6+.62*sin(4.5*t)
      const sway=sin(t*2.41),lift=flight*(1.012+.073*pace+.046*sway*(1-.64*focus)+.019*cos(4.4*t))
      skin.position.y=base+lift
      skin.position.x=.064*flight*cos(t*1.65)
      skin.position.z=.061*flight*sin(t*2.1)
      const lean=flight*(.098+.34*pace+.047*sway)
      trunk.rotation.x+=lean
      head.rotation.x-=focus*lean
      trunk.rotation.z+=flight*.069*cos(t*2.35)
      // The human pose already handles conversation. Quiet the balancing
      // motion while hovering in front of the listener.
      const balance=1-.85*focus
      for(const {k,upper,fore,thigh,shin,foot} of sides){
        upper.rotation.z+=flight*k*(.27+.2*pace+.114*balance*cos(t*3.1+k))
        upper.rotation.x+=flight*(.21*pace-.18-.13*balance*sway)
        fore.rotation.x-=flight*.14
        thigh.rotation.x+=flight*(.14*pace-.058+.07*k*cos(t*2.8))
        shin.rotation.x+=flight*(.39+.36*pace+.15*k)
        foot.rotation.x+=flight*.55
        const palm=particles.palms[k<0?0:1].set(k*.063,-.338,.097)
        for(let joint=fore;joint&&joint!==actor;joint=joint.parent){
          palm.multiply(joint.scale).applyQuaternion(joint.quaternion).add(joint.position)
        }
      }
      beat.value=cos(flutter)*flight
      for(const {mesh,k,lower} of wings){
        const a=flutter-(lower?.46:0)
        // As she settles onto her back, roll the trailing edges off the floor.
        const angle=flight*(.48+.43*sin(a)+.23*pace)-.164*(1-flight)
        mesh.rotation.set(flight*.145*cos(a),k*angle,k*((lower?-.22:.728)+flight*.13*cos(a+.71)),'YXZ')
      }
      particles.points.visible=flight>.52
      particles.phase.value.set(t,lift,Math.max(speaking,focus*.76),pace)
      return eyes*scale+lift
    },
    dispose(){
      particles.dispose()
      circlet.geometry.dispose()
      circlet.material.dispose()
      for(const {mesh} of wings)mesh.geometry.dispose()
      material.dispose()
    }
  }
}
