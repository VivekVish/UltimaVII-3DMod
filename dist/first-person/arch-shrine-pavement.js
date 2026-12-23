import * as T from './lib/three.module.min.js'

// Inlaid stone just above the three tiers of native 1014 floor slabs.
// Preserve the worn joints, but use one continuous design across slabs.
const stonework=`
  varying vec3 paving;
  float stoneHash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float stoneNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(stoneHash(i),stoneHash(i+vec2(1.,0.)),f.x),
      mix(stoneHash(i+vec2(0.,1.)),stoneHash(i+1.),f.x),f.y);
  }
  float inset(float x,float r,float blur){
    return 1.-smoothstep(r,r+blur,abs(x));
  }
  vec4 stone(vec2 p){
    float r=length(p),a=atan(p.x,p.y);
    float blur=clamp(max(length(dFdx(p)),length(dFdy(p))),.002,.063);
    float edge=max(abs(p.x),abs(p.y));
    float tier=edge>6.?8.:edge>4.?6.:4.;
    float border=tier-edge;
    vec2 tile=floor(p*2.);
    float grain=stoneHash(tile);
    vec2 uv=fract(p*2.)-.5;
    float seam=inset(.5-max(abs(uv.x),abs(uv.y)),.004,blur*2.);
    float clouds=stoneNoise(p*2.)+.45*stoneNoise(p*7.)+.19*stoneNoise(p*23.);
    float veins=abs(sin(p.x*7.-p.y*11.+9.*clouds));
    float marble=.59+.41*clouds+.24*grain+.217*inset(veins,.033,blur*35.);
    vec3 deep=vec3(.027,.058,.119),lapis=vec3(.052,.153,.211);
    vec3 pearl=vec3(.53,.477,.36),gold=vec3(.99,.60,.205);
    vec3 base=mix(deep,lapis,.28+.41*grain);
    float fillet=max(inset(border-.084,.017,blur),inset(border-.249,.008,blur));
    float inlay=fillet;
    if(edge<4.){
      // A compass rose inside the raised platform. Relate the twelve
      // spokes and sixty minute incisions to the clock overhead.
      float sector=mod(a+.26179939,.52359878)-.26179939;
      vec2 q=r*vec2(sin(sector),cos(sector));
      float line=abs(q.x)-(.42-.223*(q.y-1.52));
      float blade=1.-smoothstep(-blur,blur,line);
      float halo=smoothstep(3.39-blur,3.39+blur,r);
      float inner=1.-smoothstep(1.58-blur,1.58+blur,r);
      base=mix(base,mix(lapis,deep,step(0.,q.x)),blade);
      base=mix(base,mix(pearl*.48,pearl*1.14,step(0.,q.x)),blade*(1.-inner)*(1.-halo));
      base=mix(base,deep,inner);
      float ring=inset(r-3.547,.159,blur);
      base=mix(base,deep,ring);
      float minute=abs(sin(a*30.))*.117;
      float mark=inset(minute,.008,blur)*inset(r-3.54,.072,blur);
      float jewel=abs(q.x)+abs(q.y-3.54);
      float gem=inset(jewel-.118,.016,blur);
      inlay=max(inlay,max(gem,mark));
      inlay=max(inlay,max(inset(r-3.392,.025,blur),inset(r-3.71,.025,blur)));
      inlay=max(inlay,max(inset(r-1.572,.029,blur),inset(r-1.696,.012,blur)));
      inlay=max(inlay,inset(line,.009,blur)*(1.-inner)*(1.-halo));
    }else{
      float strip=abs(border-1.);
      base=mix(base,pearl*.74,1.-smoothstep(.58,.59+blur,strip));
      inlay=max(inlay,inset(strip-.624,.023,blur));
      float knot=abs(abs(uv.x)+abs(uv.y)-.23);
      inlay=max(inlay,inset(knot,.022,blur*2.)*inset(strip-.75,.188,blur));
    }
    vec3 colour=mix(base*marble*(1.-.52*seam),gold*(.85+.24*clouds),inlay);
    return vec4(colour,inlay);
  }
`

let surface
function material(){
  const mat=new T.MeshStandardMaterial({roughness:.41,metalness:.095})
  mat.customProgramCacheKey=()=> 'shrine-stone'
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 paving;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n paving=position;')
    shader.fragmentShader=stonework+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec4 inlaid=stone(paving.xz);
        diffuseColor.rgb*=inlaid.rgb;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.41,.245,inlaid.a);`)
  }
  return mat
}

export function shrinePavement(){
  const pos=[],indices=[]
  function slab(x,z,u,v,y){
    const n=pos.length/3
    pos.push(x,y,z,x,y,v,u,y,v,u,y,z)
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  slab(-4,-4,4,4,1.499)
  for(const width of [6,8]){
    const y=width===6?.999:.499,r=width-2
    slab(-width,-width,width,-r,y)
    slab(-width,r,width,width,y)
    slab(-width,-r,-r,r,y)
    slab(r,-r,width,r,y)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const floor=new T.Mesh(g,surface??=material())
  floor.name='Shrine of Spirituality inlay'
  floor.receiveShadow=true
  floor.position.y=-2.75
  return floor
}

// Reflect the cylinder, not the captive or the stars, in the stone.
// Projecting the finite light source along the reflected view vector
// keeps the glints in perspective without a second scene render.
let reflection
export function barrierReflection(time){
  reflection??=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
    vertexShader:`
      varying vec2 p;
      varying vec3 eye;
      void main(){
        p=position.xz-.5;
        eye=cameraPosition-modelMatrix[3].xyz-vec3(.5,0.,.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 eye;
      uniform float time;
      void main(){
        vec2 slope=(eye.xz-p)/max(.1,eye.y);
        float h=clamp(dot(p,slope)/max(.001,dot(slope,slope)),1.09,3.24);
        vec2 projected=p-slope*h;
        float r=length(projected),d=length(p);
        float ripple=.5+.5*sin(21.*projected.x+sin(17.*projected.y+time*.7));
        float soft=exp(-r*r*.66)+.6*exp(-abs(r-1.)*3.5);
        float edge=1.-smoothstep(2.5,3.89,max(abs(p.x+.5),abs(p.y+.5)));
        float bounce=.12*soft*(.64+.36*ripple)+.155*exp(-abs(d-1.04)*1.81);
        gl_FragColor=vec4(1.,.68,.31,bounce*edge);
      }`
  })
  const surface=new T.Mesh(new T.PlaneGeometry(8,8).rotateX(-Math.PI/2),reflection)
  surface.name='Time barrier reflection'
  surface.position.set(-.5,1.506-3.662,-.5)
  return surface
}
