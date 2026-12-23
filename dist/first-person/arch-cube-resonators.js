import * as T from './lib/three.module.min.js'
import {construction,batchGeometry} from './arch-geometry.js'
import {field,turbulence} from './arch-generator-fields.js'

// The Generator transmits a voice. Two flared bells flank the blue
// entrance. Their bronze pipes grow longer towards the outer corners.
// Use the same central diamond, raised cube seal and dark alloy as 240.
const {PI,sin,cos}=Math,quarter=PI/2,turn=2*PI,sides=[-1,1]
const brass=0xc79b5b,bronze=0x995833,edge=0xfbd485,gunmetal=0x555667
const charcoal=0x232536,enamel=0x1c3b44,ice=0x8ecaff,blue=0x206def

function relief(){
  const b=construction()
  // Local coordinates in the front face. The back edge of the fittings
  // meets the actual shell. Keep the rectangular doorway clear.
  const hoop=b.primitive(new T.TorusGeometry(1,.024,6,48))
  const bell=b.primitive(new T.LatheGeometry([
    [.17,.04],[.22,.05],[.246,.105],[.29,.114],[.32,.092],[.37,.088],
    [.41,.14],[.49,.176],[.511,.153],[.522,.153],[.55,.211],[.72,.267],
    [.93,.312],[.972,.397],[1.02,.414],[1.08,.386],[1.13,.302],
    [1.16,.23],[1.14,.157],[1.07,.094],[1.06,.005]
  ].reverse().map(([r,y])=>new T.Vector2(r,y)),40))
  const plate=(tint,x,y,z,w,h,d,a=0)=>b.block('brass',tint,x,y,z,w,h,d,a)
  const pin=(tint,x,y,z,w,h=w)=>b.foliage('brass',tint,x,y,z,w,h,w*.63)
  const ring=(tint,x,y,z,r,k=1)=>hoop('brass',tint,x,y,z,r,r,k)
  for(const s of sides){
    const mid=s*3.89
    // Deep sockets seat the pipes in the floor, below the first collar.
    for(const [tint,h,y,w] of [[gunmetal,.46,.423,2.537],[brass,.167,.203,2.698],
      [bronze,.16,.083,2.869],[brass,.124,.665,2.621],[edge,.031,.61,2.674]])
      plate(tint,mid,y,.134,w,h,w*.208)
    for(let i=-3;i<=3;i++){
      const x=mid+i*s*.346,top=6.505+(i+3)*.641
      // Fluted chambers with rolled lips, narrow air slots and a pair
      // of collars, topped with a pointed finial.
      b.cylinder('brass',i%2?bronze:brass,x,top*.5,.115,.298,top,.298)
      plate(charcoal,x,top-.626,.263,.157,.907,.023)
      plate(blue,x,top-.655,.279,.048,.753,.014)
      for(const y of [top-.13,top-1.124,1.01]){
        b.tower('brass',edge,x,y,.114,.346,.062,.346)
        b.tower('brass',gunmetal,x,y-.082,.114,.338,.094,.338)
      }
      b.spire('brass',brass,x,top+.174,.116,.312,.426,.312)
      pin(edge,x,top+.42,.116,.092,.193)
      plate(bronze,x,.441,.399,.21,.21,.06,quarter/2)
      pin(ice,x,.441,.453,.079)
    }
    // The bells and pipes are recessed in a stepped diamond mount.
    const y=2.992
    for(const [tint,w,z] of [[bronze,2.365,.279],[edge,2.305,.29],
      [charcoal,2.254,.309],[brass,1.992,.333],[enamel,1.935,.365]])
      plate(tint,mid,y,z,w,w,.056,quarter/2)
    for(let j=0;j<4;j++){
      const dx=sin(j*quarter),dy=cos(j*quarter)
      pin(ice,mid+1.48*dx,y+1.48*dy,.392,.122,.122)
      pin(brass,mid+1.317*dx,y+1.317*dy,.409,.14)
    }
    bell('brass',bronze,mid,y,.385,1,1,1,0,quarter)
    for(const [tint,z,r,k] of [[bronze,.59,1.177,1.38],[edge,.765,1.089,1.7],
      [charcoal,.748,.952,1.87],[blue,.722,.884,1],[gunmetal,.641,.676,2.24],
      [edge,.637,.603,.79],[blue,.58,.512,1.01],[edge,.538,.395,.76]])
      ring(tint,mid,y,z,r,k)
    for(let i=0;i<24;i++){
      const a=i*turn/24,u=sin(a),v=cos(a)
      plate(i%3?bronze:edge,mid+.752*u,y+.752*v,.686,.047,.188,.067,-a)
      pin(i%3?brass:ice,mid+1.047*u,y+1.047*v,.802,.071)
    }
    pin(blue,mid,y,.52,.659)
    pin(ice,mid,y,.601,.492)
    // Ribbed corner rails and their square strap buckles.
    const x=s*5.57
    plate(gunmetal,x,5.876,.102,.448,11.604,.112)
    for(const t of sides)plate(brass,x+t*.159,5.876,.171,.057,11.64,.095)
    for(let i=0;i<7;i++){
      const v=.687+1.749*i
      plate(bronze,x,v,.235,.58,.678,.124)
      plate(edge,x,v,.3,.587,.507,.047)
      plate(charcoal,x,v,.33,.325,.325,.063,quarter/2)
      pin(ice,x,v,.38,.117)
    }
    for(const t of sides){
      // Raised borders terminate at the geometric emblem above the door.
      const a=-s*t*quarter/2,cut=t>0?0:1.62
      for(const [tint,r,w,z] of [[charcoal,2.018,.159,.048],[brass,2.015,.066,.119],
        [edge,1.904,.03,.094],[blue,1.778,.024,.099]])
        plate(tint,s*(r+cut*.5),5.88+t*(r-cut*.5),z,5.635-cut*Math.SQRT2,w,.067,a)
      for(let i=0;i<7;i++){
        const r=.345+i*.497
        if(r<cut)continue
        plate(bronze,s*r,5.88+t*(4.04-r),.164,.168,.168,.081,quarter/2)
        pin(i%2?ice:edge,s*r,5.88+t*(4.04-r),.217,.092)
      }
    }
    // Thick square jambs are centred on the native doorway, half a
    // tile west of the centre of the entire Generator.
    const post=-.5+1.727*s
    plate(bronze,post,1.79,.332,.246,3.464,.167)
    for(const t of sides)plate(edge,post+t*.113,1.79,.435,.03,3.464,.046)
    for(let i=0;i<11;i++)pin(i%3?brass:ice,post,.183+.301*i,.451,.089,.161)
    for(const j of [0,1]){
      const y=.079+3.295*j
      plate(brass,post,y,.455,.42,.112,.135)
      plate(edge,post,y+.082,.455,.46,.054,.211)
    }
  }
  // A metal lintel bridges the two posts. Its keystone caps the
  // doorway below the lower tip of the emblem.
  plate(gunmetal,-.5,3.319,.297,3.324,.292,.141)
  for(const i of [-1,1])plate(brass,-.5,3.319+i*.106,.378,3.289,.037,.049)
  for(let i=-6;i<=6;i++){
    const x=-.5+i*.243
    plate(bronze,x,3.317,.411,.123,.123,.052,quarter/2)
    pin(edge,x,3.317,.453,.074)
  }
  for(const [tint,w,z] of [[brass,.572,.454],[charcoal,.489,.48],[bronze,.421,.511]])
    plate(tint,-.5,3.254,z,w,w,.051,quarter/2)
  pin(ice,-.5,3.254,.581,.271)
  // A faceted, three-tone isometric cube. The dark corner points pick
  // up the ice blue of the corresponding edges on the entrance.
  for(const [tint,w,z] of [[brass,2.717,.124],[edge,2.654,.152],
    [charcoal,2.586,.201],[bronze,2.359,.236],[enamel,2.21,.28]])
    plate(tint,0,5.88,z,w,w,.079,quarter/2)
  for(let i=0;i<6;i++){
    const a=i*turn/6,c=cos(a),s=sin(a)
    const u=sin(a+turn/12),v=cos(a+turn/12)
    for(const [tint,r,w] of [[brass,1.034,.098],[ice,.978,.017],[edge,1.141,.036]])
      plate(tint,r*u,5.88+r*v,.364,1.162*r,w,.084,-a-turn/12)
    pin(ice,s*1.196,5.88+c*1.196,.452,.122)
    if(i%2){
      plate(brass,s*.582,5.88+c*.582,.386,.091,1.175,.088,-a)
      plate(ice,s*.565,5.88+c*.565,.444,.028,1.102,.012,-a)
    }
    for(let j=-2;j<=2;j++)plate(bronze,1.078*u+.158*j*v,5.88+1.078*v-.158*j*u,.424,.046,.041,.021,-a-turn/12)
  }
  pin(ice,0,5.88,.459,.282)
  return b.finish()[0]
}

const vertex=`
  varying vec3 p,eye,n,paint;
  void main(){
    p=position;
    eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    n=normal;
    paint=color;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

const finish=turbulence+`
  varying vec3 n,paint;
  uniform float stage;
  void main(){
    vec3 N=normalize(n),V=normalize(eye);
    float pulse=.5+.5*cos(time*4.1-1.9*p.y+.64*abs(p.x));
    float rough=fogNoise(p.xy*28.+p.z*11.);
    float age=.42*fogNoise(p.xy*7.)+.58*fogNoise(p.xy*2.7+rough*.23);
    float oxide=smoothstep(.52,.88,age)*(.26+.54*rough);
    float grain=hash(floor(p.xy*133.));
    vec3 bronze=mix(paint,vec3(.014,.057,.061),oxide);
    vec3 key=normalize(vec3(-.58,.87,.43));
    vec3 rim=normalize(vec3(.8,.25,.29));
    vec3 door=normalize(vec3(-.5,1.31,1.36)-p);
    float light=.063+.65*max(dot(N,key),0.)+.14*max(dot(N,rim),0.);
    float bevel=pow(max(dot(N,normalize(key+V)),0.),39.);
    float shine=pow(max(dot(N,normalize(rim+V)),0.),76.);
    float brushed=.67+.33*fogNoise(vec2(p.x*18.,p.y*160.));
    vec3 col=(.27+.5*rough+.21*grain)*light*bronze;
    col+=vec3(.071,.12,.32)*max(dot(N,door),0.)*exp(-.62*length(p.xy-vec2(-.5,1.32)));
    col+=((.17+.57*paint)*bevel+vec3(.75,.84,1.)*.31*shine)*brushed;
    float radius=length(vec2(abs(p.x)-3.89,p.y-2.992));
    float occlusion=(.37+.63*smoothstep(0.,1.3,p.y))*(.57+.43*smoothstep(.05,.33,p.z));
    occlusion*=1.-.59*(1.-smoothstep(1.18,1.55,radius))*(1.-smoothstep(.21,.45,p.z));
    col*=occlusion;
    // Reflected blue from the resonating crystal spills into each bell.
    col+=vec3(.022,.11,.41)*exp(-radius*2.1)*(.49+.59*pulse);
    vec2 tile=vec2(abs(p.x),p.y-5.88);
    float r=max(tile.x,.5*tile.x+.866*abs(tile.y));
    if(r<.98&&p.z<.327){
      float plane=tile.y>tile.x*.577?.84:p.x<0.?1.:.28;
      col+=vec3(.019,.103,.27)*plane*(.29+.71*rough+.37*pulse);
    }
    if(paint.b>.34&&paint.b>paint.r*1.8)
      col=(.67+pulse*.84)*paint+vec3(.16,.32,.48)*rough;
    col+=vec3(.44,.72,1.)*stage*stage*.109*(.43+.57*rough);
    gl_FragColor=vec4(col,1.);
  `

const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export function resonance(fragment,options){
  const material=field(fragment,options)
  if(reduced)material.onBeforeRender=()=>{
    material.uniforms.time.value=reduced.matches?0:performance.now()*.001
  }
  return material
}

let metal,batch
export function cubeResonators(body,stage){
  if(!metal){
    metal=resonance(finish,{vertexShader:vertex,vertexColors:true})
    metal.uniforms.stage=stage
    batch=relief()
  }
  const front=new T.Mesh(batchGeometry(batch),metal)
  front.name='Bronze resonators'
  front.position.set(0,-5.88,5.88)
  front.onBeforeRender=body.onBeforeRender
  body.add(front)
  return front
}
