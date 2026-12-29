import * as T from 'three'

// Trace the boundaries of the installed glyphs, including their counters.
// Keeping the outlines in memory lets the original signature and logo be
// cast as solid, bevelled letters without shipping outlines or textures.
function outlines({pixels,width,height},test,top=0){
  const stride=width+1,edges=new Map()
  const marked=new Uint8Array(width*height)
  for(let i=0;i<marked.length;i++){
    const k=i*4
    if(pixels[k+3]&&test(pixels[k],pixels[k+1],pixels[k+2],i%width,Math.floor(i/width)))marked[i]=1
  }
  function edge(a,b){
    if(!edges.has(a))edges.set(a,[])
    edges.get(a).push(b)
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,p=y*stride+x
    if(!marked[i])continue
    if(!marked[i-width])edge(p,p+1)
    if(x===width-1||!marked[i+1])edge(p+1,p+stride+1)
    if(!marked[i+width])edge(p+stride+1,p+stride)
    if(!x||!marked[i-1])edge(p+stride,p)
  }
  const faces=[],holes=[]
  while(edges.size){
    const start=edges.keys().next().value
    let p=start,points=[]
    do{
      points.push(new T.Vector2(p%stride,200-top-Math.floor(p/stride)))
      const next=edges.get(p)
      const old=p
      p=next.pop()
      if(!next.length)edges.delete(old)
    }while(p!==start)
    const area=T.ShapeUtils.area(points)
    if(Math.abs(area)<12)continue
    // A short circular filter rounds the staircase of the DOS raster.
    const n=points.length
    for(let k=0;k<7;k++)points=points.map((v,i)=>v.clone().multiplyScalar(.5)
      .addScaledVector(points[(i+n-1)%n],.25).addScaledVector(points[(i+1)%n],.25))
    points=points.filter((v,i)=>{
      const a=points[(i+n-1)%n],b=points[(i+1)%n]
      return Math.abs((a.x-v.x)*(b.y-v.y)-(a.y-v.y)*(b.x-v.x))>.001
    })
    if(points.length<3)continue
    if(area<0)faces.push(points)
    else holes.push(points)
  }
  const shapes=faces.map(face=>new T.Shape(face))
  for(const hole of holes){
    const {x,y}=hole[0]
    const k=faces.findIndex(loop=>{
      let inside=false
      for(let i=0;i<loop.length;i++){
        const a=loop[i],b=loop[(i+1)%loop.length]
        if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside
      }
      return inside
    })
    if(k>=0)shapes[k].holes.push(new T.Path(hole))
  }
  return shapes
}

const vertex=`
varying vec3 p,N,V;
void main(){
  p=position;
  N=normalMatrix*normal;
  vec4 eye=modelViewMatrix*vec4(position,1.);
  V=-eye.xyz;
  gl_Position=projectionMatrix*eye;
}`

const material=`
varying vec3 p,N,V;
uniform int metal;
float grain(vec2 v){
  vec3 q=fract(v.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float field(vec2 v){
  vec2 i=floor(v),f=fract(v);
  f=f*f*(3.-2.*f);
  return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
             mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
}
float stone(vec2 v){
  float s=0.,a=.52;
  for(int i=0;i<6;i++){
    s+=a*field(v);
    v=mat2(1.65,-1.21,1.21,1.65)*v+17.1;
    a*=.5;
  }
  return s;
}
vec3 spectrum(float u){
  vec3 c=mix(vec3(.94,.04,.014),vec3(1.,.92,.04),smoothstep(.0,.53,u));
  c=mix(c,vec3(.64,.99,.18),smoothstep(.52,.65,u));
  c=mix(c,vec3(.61,.99,.92),smoothstep(.61,.76,u));
  return mix(c,vec3(.91,1.,1.),smoothstep(.76,1.,u));
}
void main(){
  vec3 normal=normalize(N),view=normalize(V);
  vec3 lamp=normalize(vec3(120.-p.x,194.-p.y,103.-p.z));
  float light=max(0.,dot(normal,lamp));
  vec3 r=reflect(-view,normal);
  float highlight=pow(max(0.,dot(normal,normalize(view+lamp))),23.);
  float sheen=smoothstep(.0,.4,r.y)-smoothstep(.46,.8,r.y);
  float spot=exp(-dot(p.xy-vec2(146.,114.),p.xy-vec2(146.,114.))*.000078);
  float grit=grain(floor(p.xy*5.))-.5;
  vec3 c;
  if(metal==0){
    // Warm, veined stone under the same pool of light as the signature.
    vec2 q=p.xy*.107;
    float vein=stone(q+2.7*stone(q*.69));
    float pale=pow(max(0.,1.-abs(vein-.5)*5.),6.);
    c=mix(vec3(.275,.183,.125),vec3(.46,.427,.39),smoothstep(.2,.75,vein));
    c+=.105*pale+.056*grit+.08*highlight;
    c*=.21+spot*(.74+.58*light);
  }else if(metal==1){
    c=vec3(1.,.65,.2)*(.28+.63*light+.45*sheen);
    c+=vec3(1.,.95,.72)*(.38*highlight+.43*pow(max(0.,r.y),3.));
    c*=.59+.58*spot;
  }else if(metal==2){
    float marble=stone(p.xy*.35);
    c=mix(vec3(.88,.75,.54),vec3(1.,.98,.92),smoothstep(.22,.68,marble));
    c*=.45+.35*light+.3*spot+.13*sheen;
    c+=.21*highlight;
    c=mix(vec3(.039,.025,.015)+.08*light,c,smoothstep(7.65,8.18,p.z));
  }else if(metal==3){
    c=vec3(.042,.028,.019)*(.42+light);
  }else{
    c=metal==4?vec3(.93,.99,1.):spectrum((173.-p.y)/47.);
    c*=.7+.28*normal.z+.23*normal.y-.16*normal.x;
    c+=vec3(.16,.16,.14)*(highlight+.68*sheen);
  }
  gl_FragColor=vec4(c,1.);
}`

function metal(kind){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:material,uniforms:{metal:{value:kind}}})
}

function cast(scene,paths,kind,z,depth,radius,lean=0){
  const geo=new T.ExtrudeGeometry(paths,{depth,bevelSize:radius,bevelThickness:radius,
    bevelOffset:kind===1?-radius:0,bevelSegments:5})
  if(lean){
    const transform=new T.Matrix4().makeShear(0,0,0,0,-lean,lean)
    geo.applyMatrix4(transform)
    geo.translate(depth*lean,-depth*lean,0)
  }
  const mesh=new T.Mesh(geo,metal(kind))
  mesh.position.z=z
  scene.add(mesh)
  return mesh
}

export function buildCredit(scene,art){
  const frame=art.raw('presents')
  const signature=outlines(frame,(r,g,b,x,y)=>{
    if(y>=112&&y<=141&&x>=105)return false
    // The two outer loops sit in shadow near the corners of the slab.
    if((x<54&&y>138)||(x>245&&y<49))return r>63&&b<r*.5&&g>b*1.4
    return (r>162&&r-b>=82)||(r>75&&b<r*.34&&g>b*1.86&&g<r*.84)
  })
  // The spotlight falls off sharply over the last few letters.
  const text=outlines(frame,(r,g,b,x,y)=>x>=106&&x<=297&&y>=113&&y<=140&&x!==277&&
    r>=Math.min(158,163-1.94*(x-247)))
  const slab=new T.BoxGeometry(358,230,7,120,76,1)
  const pos=slab.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    pos.setXYZ(i,x+160,y+100,pos.getZ(i)-13+.16*Math.sin(.61*x+.4*y)*Math.cos(.53*y))
  }
  slab.computeVertexNormals()
  scene.add(new T.Mesh(slab,metal(0)))
  cast(scene,signature,3,-9.,3.2,.38,.47)
  cast(scene,signature,1,-5.,2.9,.75)
  cast(scene,text,2,-8.7,8.2,.27,.74)
}

export function buildLogo(scene,art){
  const logo=art.raw('logo')
  const outline=outlines(logo,()=>true,25)
  const rim=outlines(logo,(r,g,b)=>Math.max(r,g,b)>90,25)
  const enamel=outlines(logo,(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b)>12,25)
  cast(scene,outline,3,-1,1.4,.36,.68)
  cast(scene,rim,4,.97,1.65,.36)
  cast(scene,enamel,5,3.1,.79,.25)
}
