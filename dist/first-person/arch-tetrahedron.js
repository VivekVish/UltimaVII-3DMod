import * as T from './lib/three.module.min.js'
import {field,turbulence,fractureStage} from './arch-generator-fields.js'
import {prism,prismLine} from './arch-prisms.js'

// Shapes 242–245 share a 16 by 15 collision footprint. Use the south-west
// quadrant, which also carries the threshold at (2743,879), as the anchor.
const X=2743.5,Z=872
const insideX=2664.5,insideZ=831
const {cos,sin,abs}=Math,half=Math.PI/2
const silver=0xc5c6cb,gold=0xffbc50,bronze=0x946745,steel=0x717589,slate=0x3d3c48
const blue=0x2858bf,ice=0x75c4ff
const enclosed=o=>o.shape===968&&o.frame===2
const lightning=o=>o.shape===179&&o.x>=2642&&o.x<=2687&&o.y>=802&&o.y<=847

// The cave interpolates its height at each tile seam. Keep the lift local
// to the rooms, including around the long northern tip of the inner vault.
export function tetraVault(x,z) {
  if(x>2721&&x<2766&&z>849&&z<894)
    return Math.max(0,1-((x-X)**2+(z-Z)**2)/441)*14.2
  if(x>2636&&x<2693&&z>791&&z<853)
    return Math.max(0,Math.min(852-z,(z-792)*.5-abs(x-insideX)))*1.22
  return 0
}

const top=[0,12.6,2.42]
const base=[[-7.76,.016,7.35],[7.76,.016,7.35],[0,.016,-7.32]]
const slope=(base[0][2]-top[2])/(top[1]-base[0][1])
function gate(r,offset) {
  const point=(x,y)=>[x-.5,y,7.35+offset-(y-.016)*slope]
  return [point(-r,.04),point(r,.04),point(0,.04+r*1.61)]
}

function outline(b,vertices,finish,tint,width) {
  for(let i=0;i<vertices.length;i++)
    prismLine(b,finish,tint,vertices[i],vertices[(i+1)%vertices.length],width)
}

// Match the buried north and west edges of the original blackrock shell.
// Rubble fills the solid rectangular corners, but never the approach from
// the south, even after the prism is returned to (2743,885) by usecode.
function debris(b,broken) {
  b.shade(0,0,0,17.1,16.2)
  for(let i=0;i<68;i++) {
    const side=Math.floor(i/17),u=(i%17-8)*.86
    const x=side<2?(side===0?-7.03:7.03):u
    const z=side>=2?(side===2?-6.55:6.71):u*.925
    if(side===3&&abs(x+.5)<3.36)continue
    const h=.86+1.37*Math.min(1,Math.max(0,(abs(x)-.46*(7-z))/4))+.63*cos(4.7*i)
    b.rock('plaster',i%3===0?0x82746b:0x6f6765,x,h*.174,z,1.78,h,1.76,.13*i,.16,i*.68)
    b.rock('plaster',0x564f51,x,.034,z,1.9,.95,1.36,0,.05,i*.38)
    b.shade(x,0,z,3.72,3.67)
    for(let j=0;j<4;j++) {
      const k=i*4+j,w=.51+.31*sin(k*2.63)
      const dx=side<2?Math.sign(x)*.65:.46*cos(k)
      const dz=side<2?.48*sin(k):Math.sign(z)*.54
      b.rock('plaster',k%3?0x827567:0x716b71,x+dx,w*(.12+.18*cos(k)),z+dz,w,w*.93,w*1.21,k,.2,k*.46)
      if(side===3)b.rock('plaster',0x948179,x+dx,.043,z+.667,w*.63,w*.42,w*.47,k,.2,k*.46)
    }
  }
  if(!broken)return
  b.block('plaster',0x201c28,0,.018,0,15.56,.036,14.55)
  for(let i=0;i<145;i++) {
    const a=2.39996*i,r=6.72*Math.sqrt(i/145)
    const x=r*cos(a),z=r*sin(a),w=.58+.33*sin(i*1.23)
    const h=.27+.18*cos(i*.51)+.084*r
    b.rock('forged',i%4?slate:steel,x,.136,z,w*1.99,h,w*1.62,a,.27,i)
    if(i%4===0)b.foliage('flame',i%3?blue:ice,x,.17+h*.5,z,.076,.096,.076)
  }
}

function trim(b) {
  // Raised gunmetal bindings and spaced, chamfered edge clips. Only the
  // southern aperture is open, so the other faces remain unambiguous.
  for(const corner of base) {
    prismLine(b,'forged',steel,corner,top,.156)
    for(let j=1;j<16;j++) {
      const at=k=>corner.map((v,i)=>v+(top[i]-v)*k/16)
      prismLine(b,'brass',j%4?steel:bronze,at(j-.07),at(j+.07),.22)
      if(j%4===0)b.foliage('flame',ice,...at(j),.33,.41,.33)
    }
  }
  b.foliage('brass',silver,...top,.33,.43,.33)
  for(const [r,d,w,finish,tint] of [
    [2.51,.019,.203,'forged',steel],[2.48,.117,.029,'brass',silver],
    [2.325,.054,.087,'brass',bronze],[2.22,.078,.134,'forged',slate],
    [2.15,.138,.038,'flame',ice],[2.1,.091,.038,'brass',silver]
  ])outline(b,gate(r,d),finish,tint,w)
  const edges=gate(2.493,.139)
  for(const index of [0,1])for(let j=1;j<19;j++) {
    const p=edges[index].map((v,i)=>v+(edges[2][i]-v)*j/19)
    b.foliage(j%3?'brass':'flame',j%3?silver:ice,...p,.115,.134,.087)
  }
}

// The brass armillary holds the same miniature tetrahedron as the loose
// prize. Only 968/2 carries the armillary and its projection on the floor.
let hoop
function cage(b) {
  hoop??=new T.TorusGeometry(1,.036,6,44)
  const ring=b.primitive(hoop)
  b.shade(0,-.5,0,1.29,1.29)
  prism(b,2,true)
  for(const s of [-1,1]) {
    ring('brass',gold,0,.246,0,.394,.394,.394,0,s*.736,s*.76-.21)
    ring('flame',0xb48031,0,.246,0,.378,.378,.378,0,s*.736,s*.76-.21)
    b.foliage('flame',gold,0,.246+s*.415,0,.087,.115,.087)
    ring('brass',bronze,0,-.481,0,.422+s*.046,.422+s*.046,.16,0,half)
  }
  ring('brass',gold,0,.246,0,.41,.41,.41,0,half)
  for(let j=0;j<9;j++) {
    const a=j*4*half/9
    b.foliage('flame',gold,.41*cos(a),.246,.41*sin(a),.044,.051,.044)
  }
}

export function tetraProp(b,o,lights) {
  if(o.shape>=242&&o.shape<=245) {
    if(o.shape!==244)return true
    b.origin(X,0,Z)
    debris(b,o.frame>=6)
    if(o.frame<6) {
      trim(b)
      lights.push([2743,1.42,880.06,8.2])
    }
  } else if(enclosed(o)) {
    cage(b)
    lights.push(b.point(.13,1.02,.54))
  } else if(lightning(o))lights.push([...b.point(0,.51,0),1.47])
  else return false
  return true
}

// Work in the local space of each triangular face. A three-component
// barycentric coordinate gives the engravings an uninterrupted path around
// the edges, without adding tessellation to any of the moving effects.
function facets(triangles) {
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(triangles.flat(2),3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(triangles.flatMap(()=>[0,0,1,0,.5,1]),2))
  geometry.computeVertexNormals()
  return geometry
}
const vertex=`
  varying vec3 p,eye,face,bary;
  void main(){
    p=position;
    eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    face=normal;
    bary=vec3(1.-uv.x-.5*uv.y,uv.x-.5*uv.y,uv.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const surface=turbulence+`
  varying vec3 face,bary;
  float least(vec3 p){return min(min(p.x,p.y),p.z);}
  float metal(vec2 q){
    return .53*fogNoise(q)+.27*fogNoise(q*3.71)+.14*fogNoise(q*11.91)+.06*fogNoise(q*27.);
  }
  vec3 star(vec2 q,float k){
    vec2 c=floor(q);
    float seed=hash(c);
    vec2 v=fract(q)-.5+.48*(vec2(hash(c+8.31),hash(c-17.51))-.5);
    float r=length(v);
    float ray=exp(-min(abs(v.x),abs(v.y))*83.-r*9.);
    float strength=smoothstep(.89,1.,seed)*(.56+.43*cos(time*2.3+seed*431.));
    return vec3(.54,.76,1.)*(3.5*exp(-19.*r)+ray)*strength*k;
  }
  // The same flash courses through a floor fissure and the shell's fault
  // lines, with the fine traces widening during the original rupture.
  float fracture(vec2 q,float fleck) {
    return abs(fogNoise(q+.019*fleck+.23*fogNoise(q*3.8)+.127*fogNoise(q*14.3))-.5);
  }
`
const shellFragment=surface+`
  uniform float stage;
  float shatter(vec2 q) {
    vec2 cell=floor(q);
    float first=8.,second=8.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) {
      vec2 g=cell+vec2(float(x),float(y));
      vec2 v=g+vec2(hash(g),hash(g+6.18))-q;
      float d=dot(v,v);
      second=min(second,max(d,first));
      first=min(first,d);
    }
    return sqrt(second)-sqrt(first);
  }
  void main(){
    vec3 v=normalize(eye);
    vec2 q=vec2((bary.y-bary.x)*7.76,bary.z*13.92);
    float patina=metal(q*.73);
    float grain=hash(floor(q*195.));
    float vein=fracture(q*.89,grain);
    float light=.53+.21*face.x+.32*face.z;
    float edge=least(bary)*13.45;
    float bevel=.84*line(edge-.17,.026)+.34*line(edge-.36,.015);
    float rim=pow(1.-clamp(dot(v,face),0.,1.),3.);
    vec3 cells=abs(fract(bary*5.+.5)-.5);
    float joint=least(cells);
    float inlay=line(joint-.026,.002)*smoothstep(.47,.6,edge);
    float relief=1.-.84*line(joint,.013)-.24*line(edge-.29,.06);
    float scuff=pow(patina,4.)*(.3+grain);
    vec3 col=vec3(.026,.031,.041)*(.16+patina+grain*.19+scuff)*light;
    col*=relief*(.92+.23*smoothstep(.016,.065,vein));
    col+=vec3(.086,.131,.18)*(rim+bevel+inlay*.26)*(.27+patina);
    float pulse=.64+.36*sin(time*.95-1.34*q.y);
    col+=vec3(.036,.185,.52)*pulse*(line(edge-.23,.008)+.31*exp(-5.*edge));
    if(face.z>.9) {
      float aperture=max(abs(p.x+.5)+.62*(p.y-.04)-2.1,0.);
      col+=vec3(.016,.122,.57)*exp(-aperture*1.87)*(.2+patina*1.42);
    }
    if(stage>.5) {
      float dist=shatter(q*.65+.11*vein+.013*grain);
      float crack=1.-smoothstep(.0,.017+.009*stage,dist);
      float surge=smoothstep(2.,4.9,stage);
      col+=star(q*2.67,stage*1.5);
      if(stage>1.5)col*=1.-.93*crack;
      col+=vec3(.65,.84,1.)*surge*(.093+crack*6.+.16*grain+scuff*1.7+1.7*exp(-dist*11.));
      col+=vec3(.73,.87,1.)*max(0.,stage-3.7);
    }
    gl_FragColor=vec4(col,1.);
  `

// A cold triangular aperture, with a slowly receding series of reflections
// and stars set behind the sill. Perspective changes as the eye passes it.
const gateFragment=surface+`
  void main(){
    vec2 uv=vec2((p.x+.5)/2.1,(p.y-1.167)/2.254);
    vec2 q=uv;
    float depth=least(bary);
    q+=normalize(eye).xy*depth*.51;
    float d=max(abs(q.x)+q.y,-2.*q.y);
    float breath=sin(time*1.67-.76*p.y);
    float fog=metal(q*4.76+vec2(.086,-.22)*time);
    float a=atan(q.y,q.x)+1.64*fog+length(q)*4.-time*.23;
    vec2 spiral=vec2(sin(a),cos(a))*length(q)*5.4;
    float cloud=fogNoise(spiral+.32*time)+.28*fogNoise(spiral*3.1);
    float ripple=abs(fract(log(max(.04,d))*2.4+time*.33)-.5);
    float rings=(.31*exp(-ripple*17.)+.74*line(ripple,.005))*fog*d;
    float flame=pow(cloud,3.)*d;
    vec3 col=vec3(.003,.007,.053);
    col+=vec3(.09,.107,.66)*(fog*fog*1.5+flame*.29);
    col+=vec3(.051,.46,1.)*(.55*rings+.41*flame+exp(-depth*15.)*(.64+.41*breath));
    col+=vec3(.48,.84,1.)*exp(-depth*78.)+star(q*7.1,2.8)+star(q*23.4,.81);
    gl_FragColor=vec4(col,1.);
  `

// Frame six has lost the blackrock faces but a last white burst is still
// visible in the centre of the debris. Frame seven has only the embers.
const burstFragment=turbulence+`
  void main(){
    vec3 n=normalize(p);
    float facing=max(.0,dot(normalize(eye),n));
    vec2 q=vec2(n.x+.65*n.z,n.y);
    float cloud=fogNoise(q*6.3-time*.45)+.32*fogNoise(q*17.6+time*.63);
    float power=pow(facing,5.)*(.57+cloud*cloud*4.8);
    gl_FragColor=vec4(vec3(.79,.85,1.)*power,1.);
  `

// Light leaking between the fallen stones, with a longer, rough specular
// reflection along the paving when the aperture is at a grazing angle.
const spillFragment=turbulence+`
  void main(){
    vec2 q=p.xy;
    float r=length(q);
    vec2 gate=q+vec2(.5,7.35);
    float d=length(gate);
    float grain=fogNoise(q*3.4)+.65*fogNoise(q*12.9);
    float pulse=.72+.28*cos(1.83*time-.61*d+grain*1.47);
    float edge=max(abs(q.x)-7.9,abs(q.y)-7.4);
    float fringe=exp(-abs(edge)*.92)*smoothstep(.3,1.26,grain);
    float crack=abs(fogNoise(q*.87+grain*.097)-.5);
    float radial=pow(.5+.5*sin(atan(q.y,q.x)*21.+grain*1.14),18.);
    float trace=exp(-crack*86.)*(.4+radial*1.8)*exp(-max(0.,r-8.25)*.54);
    float slope=abs(eye.y);
    float highlight=abs(gate.x*.32+(eye.x*.82+.31*(grain-.8))*max(0.,-gate.y));
    float streak=exp(-2.3*highlight)*pow(1.-slope,2.)*exp(-d*.28);
    float intensity=(.054*fringe+.092*trace+.38*streak+.23*exp(-.49*d))*pulse;
    float fade=1.-smoothstep(11.5,15.9,max(abs(q.x),abs(q.y)));
    vec3 pool=vec3(.056,.34,.83)*intensity*grain;
    gl_FragColor=vec4(pool,fade);
  `

// Shape 18/21 is almost black, edged by frames 17–20 and 22–26. Follow
// all 23 two-row steps from U7CHUNKS, including the two-tile north point.
// Each tread is level with the normal floor and the perimeter is solid void.
function floorGeometry() {
  const bands=[]
  for(let i=0;i<23;i++) {
    const w=1+i,z=-29.5+i*2
    const a=[-w,0,z],b=[w,0,z],c=[w,0,z+2],d=[-w,0,z+2]
    bands.push([a,d,c],[a,c,b])
  }
  return facets(bands)
}
const floorFragment=surface+`
  void main(){
    vec2 q=p.xz;
    float rim=min(16.5-q.y,(q.y+31.5)*.5-abs(q.x));
    vec3 lattice=vec3(q.y-16.5,.5*q.y+q.x+.75,.5*q.y-q.x+.75);
    float seam=least(abs(fract(lattice/4.+.5)-.5));
    float patina=metal(q*1.4);
    float grain=hash(floor(q*128.))*.37+.32;
    float gloss=pow(1.-clamp(normalize(eye).y,0.,1.),4.);
    vec2 local=q+vec2(.5,0.);
    float r=length(local),a=atan(local.x,local.y);
    float jewel=abs(max(-local.y,abs(local.x)*.866+.5*local.y));
    float linework=line(jewel-.61,.035)+line(jewel-.77,.016)+line(r-1.72,.015);
    float dashes=step(.42,fract(a*3.8197))*line(r-1.614,.04);
    float band=line(rim-.61,.093)+line(rim-.86,.021);
    float vein=fracture(q,grain);
    vec3 col=vec3(.018,.023,.033)*(.47+patina+grain*.17)*(1.-.84*line(seam,.004));
    col+=vec3(.037,.075,.14)*gloss*(.29+patina+grain*.29);
    col+=vec3(.044,.231,.49)*(.63*band+.15*line(seam-.013,.001));
    col+=vec3(.021,.135,.29)*exp(-max(0.,rim)*.37)*(.17+.46*patina+1.37*exp(-vein*57.));
    float trace=pow(.5+.5*cos(3.*a),58.)*exp(-.12*r);
    col+=vec3(.24,.116,.044)*exp(-.62*r)*(.47+grain+patina+trace);
    col+=vec3(1.,.43,.092)*(.74*linework+.43*dashes+.14*trace);
    gl_FragColor=vec4(col,1.);
  `

// Three walls start beyond the outermost traversable square. Spring the
// sloped panels above head height so even the corners remain usable.
function vaultGeometry() {
  const rim=[[-24.6,0,17.38],[24.6,0,17.38],[0,0,-32.8]]
  const walls=[]
  for(let i=0;i<3;i++) {
    const a=rim[i],b=rim[(i+1)%3],c=[b[0],3.13,b[2]],d=[a[0],3.13,a[2]]
    walls.push([a,b,c],[a,c,d],[d,c,[0,18.31,0]])
  }
  return facets(walls)
}

const vaultFragment=surface+`
  void main(){
    vec2 q=vec2((p.x*face.z-p.z*face.x),p.y);
    float patina=metal(q*.23);
    float edge=least(bary);
    float bevel=line(edge-.016,.002)+line(edge-.034,.0005);
    float clouds=fogNoise(q*.24+.31*patina+vec2(0.,time*.064));
    float point=pow(patina+.39*clouds,3.);
    float d=abs(p.y-3.07);
    float rim=.89*line(d,.032)+.62*line(d-.39,.014)+.29*exp(-d*2.);
    float rail=0.;
    if(p.y>3.13) {
      float row=abs(fract(bary.z*6.+.5)-.5);
      float ribs=abs(fract((bary.y-bary.x)/max(.01,1.-bary.z)*9.+.5)-.5);
      rail=bevel*.41+.31*line(row,.006)+.24*line(ribs,.016);
      rail+=exp(-edge*28.)*.45+exp(-abs(18.3-p.y)*.57);
    }
    float spark=fracture(q*.48,patina);
    float pulse=.5+.5*cos(.95*time-patina*5.-.67*p.y);
    vec3 col=vec3(.008,.014,.033)*(.51+patina);
    col+=vec3(.042,.127,.24)*(point*.8+rail+rim);
    col+=vec3(.099,.28,.73)*exp(-spark*62.)*pulse*point;
    col+=star(q*2.67,.72);
    gl_FragColor=vec4(col,1.);
  `

const lightningFragment=turbulence+`
  uniform mat4 modelMatrix;
  void main(){
    vec2 q=p.xy;
    float fade=1.-smoothstep(.61,1.96,length(q));
    float t=floor(time*4.);
    float spark=hash(floor((modelMatrix*vec4(0.,0.,0.,1.)).xz)+t);
    float offset=1.9*spark;
    float dx=abs(q.x-.6*q.y+.94*fogNoise(vec2(q.y*3.1,offset))-.47);
    float dy=abs(q.y+.38*q.x+.41*fogNoise(vec2(q.x*6.7,offset)));
    float trace=3.*exp(-92.*dx)+1.27*exp(-95.*dy)+.67*exp(-15.*dx);
    vec3 col=vec3(.086,.32,.82)*(.124+trace);
    col+=vec3(.86,.83,.59)*line(dx,.017)*2.;
    gl_FragColor=vec4(col,fade*(.09+smoothstep(.51,1.,spark)));
  `

// The warm shaft terminates at the caged prism. Dissolve the edges and
// scatter motes through the shaft rather than obscuring the centre.
const beamFragment=turbulence+`
  void main(){
    float y=p.y+8.85;
    float a=atan(p.x,p.z)*.159155;
    vec2 q=vec2(a*26.,y*2.-time*.53);
    float flecks=hash(floor(q));
    float dust=step(.87,flecks)*exp(-length(fract(q)-.5)*17.);
    float ray=pow(.5+.5*sin(50.2655*a+time*.32+y*.33),8.);
    float power=(.06+.3*ray+3.*dust)*(.32+.68*exp(-y*.25));
    gl_FragColor=vec4(vec3(1.,.51,.087)*power,1.);
  `

let shell,portal,spill,burst,floor,vault,bolt,beam
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false}
export function addTetraFields(group,o) {
  function add(name,geometry,material,x,y,z) {
    const part=new T.Mesh(geometry,material)
    part.name=name
    part.position.set(x,y,z)
    group.add(part)
    return part
  }
  if(o.shape===244&&o.frame<6) {
    if(!shell) {
      shell=field(shellFragment,{vertexShader:vertex})
      shell.uniforms.stage={value:0}
      portal=field(gateFragment,{vertexShader:vertex})
      spill=field(spillFragment,additive)
    }
    const faces=base.map((v,i)=>[v,base[(i+1)%3],top])
    const skin=add('Tetrahedron Generator',facets(faces),shell,X,0,Z)
    skin.onBeforeRender=fractureStage(shell,o.frame)
    add('Tetrahedron entrance',facets([gate(2.1,.096)]),portal,X,0,Z)
    add('Blue reflections',new T.PlaneGeometry(32,32,12,12),spill,X,.014,Z).rotation.x=-half
  } else if(o.shape===244&&o.frame===6) {
    burst??=field(burstFragment,additive)
    add('Final flash',new T.SphereGeometry(4.8,32,18),burst,X,.88,Z)
  } else if(lightning(o)) {
    if(o.x===2661&&o.y===837) {
      floor??=field(floorFragment,{vertexShader:vertex})
      vault??=field(vaultFragment,{vertexShader:vertex,side:T.BackSide})
      add('Tetrahedron floor',floorGeometry(),floor,insideX,.009,insideZ)
      add('Inside the Tetrahedron',vaultGeometry(),vault,insideX,0,insideZ)
    }
    bolt??=field(lightningFragment,additive)
    add('Lightning',new T.PlaneGeometry(4,4),bolt,o.x-1.5,.024,o.y-1.5).rotation.x=-half
  } else if(enclosed(o)) {
    beam??=field(beamFragment,additive)
    add('Enclosed prism',new T.CylinderGeometry(.255,.175,17.7,24,1,true),beam,o.x,o.z*.5+9.16,o.y)
  }
}
