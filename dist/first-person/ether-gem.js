import * as T from './lib/three.module.min.js'

// 02f8 changes the little blue stone itself from 12 to 13. Keep the
// same cut after the mirror breaks. The Castle of Fire crystal is 14.
export const isEtherGem=o=>o.shape===760&&(o.frame===12||o.frame===13)

// From the small flat culet up to the broad table. Stagger the star
// facets by half a sector. A thin polished girdle separates the crown
// from the deeper pavilion on the underside.
const cuts=new Map()
function cut(near){
  if(cuts.has(near))return cuts.get(near)
  const sides=near?20:8,points=[]
  const rings=near?[
    [.15,-.72,0],[.22,-.685,.5],[.62,-.387,0],[.967,-.066,.5],
    [.996,-.026,.5],[1,.033,.5],[.981,.072,.5],[.762,.348,0],[.52,.53,.5],[.48,.542,.5]
  ]:[[.15,-.72,0],[1,0,.5],[.48,.542,0]]
  function at(row,i){
    const [r,y,offset]=rings[row],a=(i+offset)*2*Math.PI/sides
    return [r*Math.sin(a),y,r*Math.cos(a)]
  }
  for(let i=0;i<sides;i++){
    const end=rings.length-1
    points.push(0,-.72,0,...at(0,i+1),...at(0,i))
    for(let j=1;j<=end;j++){
      const a=at(j-1,i),b=at(j-1,i+1),c=at(j,i+1),d=at(j,i)
      if(rings[j][2]>rings[j-1][2])points.push(...a,...b,...d,...b,...c,...d)
      else points.push(...a,...b,...c,...a,...c,...d)
    }
    points.push(0,.542,0,...at(end,i),...at(end,i+1))
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  // Merging into a room bakes the world translation into position.
  // Carry the stone-local coordinates in the unused pigment channel.
  mesh.setAttribute('color',mesh.attributes.position)
  mesh.userData.bakedPaint=true
  mesh.computeVertexNormals()
  cuts.set(near,mesh)
  return mesh
}

export function etherGem(b,o){
  if(!isEtherGem(o))return false
  const r=.148
  b.primitive(cut(b.near))(o.frame===13?'boundGem':'etherGem',0xffffff,0,.72*r,0,r,r,r)
  b.shade(0,0,0,.49,.49)
  return true
}

// A temporary prop on the dragon's tongue uses the same local geometry.
// Both resources belong to the shared jewel cache, never to an actor.
export function offeredGem(){
  const gem=new T.Mesh(cut(true),etherMaterial(false))
  gem.name='Ether Gem'
  return gem
}

const vertexShader=`
  #include <fog_pars_vertex>
  varying vec3 p,n,eye;
  void main(){
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    p=color;
    n=normal;
    // The turntable uses an orthographic lens, the room a perspective one.
    vec3 toEye=isOrthographic?vec3(0.,0.,1.):-mvPosition.xyz;
    eye=toEye*normalMatrix;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`

const fragmentShader=`
  #include <fog_pars_fragment>
  varying vec3 p,n,eye;
  uniform mat3 normalMatrix;
  uniform float pulse;
  uniform bool bound;

  // A pair of polygonal cones brackets the facets. Trace the second
  // surface inside the stone, where the crown refracts the pavilion.
  void planeHit(vec3 start,vec3 ray,vec3 plane,float offset,inout float t,inout vec3 face){
    float speed=dot(ray,plane);
    float gap=offset-dot(start,plane);
    if(speed>.0001 && gap>0. && gap<t*speed){
      t=gap/speed;
      face=plane;
    }
  }
  vec3 interior(vec3 start,vec3 ray,out vec3 face){
    float t=5.;
    face=vec3(0.,1.,0.);
    planeHit(start,ray,vec3(0.,1.,0.),.547,t,face);
    planeHit(start,ray,vec3(0.,-1.,0.),.723,t,face);
    vec2 radial=vec2(1.,0.);
    for(int i=0;i<12;i++){
      planeHit(start,ray,vec3(radial.x,.91,radial.y),1.076,t,face);
      planeHit(start,ray,vec3(radial.x,-1.18,radial.y),1.085,t,face);
      radial=mat2(.866025,.5,-.5,.866025)*radial;
    }
    face=normalize(face);
    return start+ray*t;
  }

  // Broad reflections alternate with slivers of white on the polished
  // edges. Resolve them in eye space so they move across a rotating cut.
  vec3 glints(vec3 ray){
    vec3 v=normalize(normalMatrix*ray);
    float key=max(0.,dot(v,vec3(-.59,.79,.155)));
    float blue=max(0.,dot(v,vec3(.79,-.32,-.521)));
    float strip=1.-smoothstep(.012,.057,abs(v.x+.32*v.y-.75));
    return vec3(.66,.82,1.)*(.31*pow(key,27.)+3.6*pow(key,126.))
      +vec3(.17,.56,.97)*pow(blue,23.)+.49*strip*smoothstep(-.6,.34,v.y);
  }

  float flecks(vec2 q){
    vec2 cell=floor(q),f=fract(q);
    vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    vec3 grain=fract((h.xxy+h.yzz)*h.zyx);
    float dust=length((f-grain.xy*.72-.14)*vec2(1.4,.91));
    return smoothstep(.83,.99,grain.z)*(1.-smoothstep(.006,.099,dust));
  }

  void main(){
    vec3 N=normalize(n+.17*p),V=normalize(eye);
    vec3 ray=refract(-V,N,.57);
    vec3 face;
    vec3 hit=interior(p,ray,face);
    vec3 bounce=reflect(ray,face);
    vec3 back;
    vec3 second=interior(hit+.001*bounce,bounce,back);
    float travel=length(p-hit)+.46*length(hit-second);
    vec3 light=glints(bounce)+.86*glints(reflect(bounce,back));
    vec3 deep=bound?vec3(.001,.005,.038):vec3(.001,.002,.037);
    vec3 body=bound?vec3(.001,.159,.78):vec3(.035,.039,.69);
    vec3 flash=bound?vec3(.048,.61,1.):vec3(.24,.412,1.);
    float band=.5+.5*sin(dot(hit,vec3(3.9,8.1,-4.2))+dot(second,vec3(3.8,-5.9,2.7)));
    float shadow=exp(-.71*travel);
    vec3 color=deep+body*shadow*(.06+1.62*band*band+1.31*pow(abs(bounce.y),4.));
    color+=light*flash*(.18+shadow);

    // The pale crescent in portrait 291 wraps around a dark blue core.
    // Sample the refracted ray nearest the centre for internal parallax.
    vec3 q=p-ray*dot(ray,p);
    float r=length(q),angle=atan(q.z,q.x+.000001);
    float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float arc=.5+.5*sin(angle+1.28*r-.35);
    float crescent=exp(-106.*pow(abs(r-.54),2.))*pow(arc,4.);
    color+=flash*(.37*crescent+.44*rim);
    vec2 depth=q.xz+q.y*vec2(.67,.58);
    float detail=1.-smoothstep(.01,.047,length(fwidth(depth)));
    float caustic=sin(15.*angle+2.6*r+1.7*hit.y);
    color+=vec3(.035,.062,.27)*detail*pow(abs(caustic),7.)*smoothstep(.21,.62,r);
    float fire=flecks(depth*19.)+.44*flecks(depth*41.);
    color+=vec3(1.,.82,.6)*fire*detail;

    if(bound){
      // The released daemon makes the gem pulse. Three curling streams
      // of white-blue light gather around one brilliant inclusion.
      float breath=.5+.5*sin(pulse*2.76);
      float a=angle*3.+r*21.-pulse*.61+.95*sin(5.*angle+8.*r+pulse);
      float ribbon=pow(.5+.5*sin(a),11.);
      float veil=1.-smoothstep(.14,.55,r);
      float core=exp(-72.*r*r);
      float thread=pow(abs(cos(a*1.5+14.*r)),18.);
      color+=flash*veil*(.037+breath*.08+ribbon*.76+thread*.18);
      color+=vec3(.59,.89,1.)*core*(.98+2.04*breath);
    }
    // A hairline at each junction picks up the reflected sky. Work in
    // object space to preserve the outline under magnification.
    float edge=abs(p.y-.54);
    float belt=abs(length(p.xz)-.996);
    float cutoff=1.-smoothstep(.004,.014,min(belt,edge));
    color+=.14*cutoff*flash*(.5+.5*sin(angle*6.4));
    color+=glints(reflect(-V,N))*(.53+.51*rim);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`

const surfaces=[]
export function etherMaterial(bound){
  const index=Number(bound)
  if(surfaces[index])return surfaces[index]
  const pulse={value:0}
  const material=new T.ShaderMaterial({
    vertexColors:true,fog:true,vertexShader,fragmentShader,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),bound:{value:bound},pulse}
  })
  if(bound)material.onBeforeRender=()=>{pulse.value=performance.now()*.001}
  return surfaces[index]=material
}
