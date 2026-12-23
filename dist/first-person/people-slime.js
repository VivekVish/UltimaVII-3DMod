import * as T from 'three';

const {sin,cos,PI,min,max}=Math;
const {clamp,damp,smoothstep}=T.MathUtils;
const tau=2*PI;

// One small, tileable field shared by every colony. Hardware interpolation
// gives continuous noise through the body, even where the surface folds.
let field;
function medium(){
  if(field)return field;
  const n=32,data=new Uint8Array(n*n*n*4);
  let bits=827415;
  for(let i=0;i<data.length;i++){
    bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;
    data[i]=bits&255;
  }
  field=new T.Data3DTexture(data,n,n,n);
  field.magFilter=field.minFilter=T.LinearFilter;
  field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping;
  field.needsUpdate=true;
  return field;
}

// The refracted ray samples the material itself, never a copy of the
// screen. A slime occupies a single opaque draw, including the hanging
// threads. No transmission buffer, alpha sorting or extra pass per animal.
function jelly(clock) {
  const mat=new T.MeshStandardMaterial({roughness:.18,metalness:.03});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.marbling={value:medium()};
    shader.uniforms.ooze={value:clock};
    const varying='varying vec3 gelPoint,gelNormal,gelView;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      gelPoint=position;
      gelNormal=normal;
      gelView=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz-position;
    `);
    shader.fragmentShader=varying+`
      uniform highp sampler3D marbling;
      uniform vec2 ooze;
      // Bright rims on a sparse scatter of trapped bubbles. Both depth
      // samples follow the same slow internal current as the green veins.
      vec2 bubbles(vec3 p) {
        vec4 seed=texture(marbling,(floor(p)+.5)/32.);
        vec3 d=fract(p)-.5+.46*(seed.xyz-.5);
        float size=.043+.153*seed.z;
        float r=length(d)/size;
        float visible=smoothstep(.59,.73,seed.w)*(1.-smoothstep(.8,1.19,r));
        float edge=smoothstep(.38,.97,r);
        float shine=max(0.,1.-length(d/size-vec3(.22,.51,-.19))*2.9);
        return vec2(visible*(edge*.52+shine*1.8),visible*(1.-edge));
      }
    `+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 viewRay=normalize(gelView),surfaceNormal=normalize(gelNormal);
      float incidence=clamp(dot(viewRay,surfaceNormal),0.,1.);
      vec3 ray=refract(-viewRay,surfaceNormal,.738);
      float height=smoothstep(.0,.51,gelPoint.y);
      float phase=ooze.x;
      vec3 point=gelPoint+ooze.y*vec3(.72,.37,1.33);
      vec3 flow=vec3(.025*sin(phase),-.041*phase,.019*cos(phase*.89));
      vec3 inside=point+.14*ray;
      vec4 cloud=texture(marbling,inside*.114+flow*.22);
      vec3 inner=inside+(cloud.xyz-.5)*.098;
      vec4 web=texture(marbling,inner*.224+flow*.16);
      vec4 fine=texture(marbling,inner*.66+flow*.31);
      float vein=abs(web.r+.20*(fine.g-.5)-.5);
      float strand=(1.-smoothstep(.004,.033,vein))*smoothstep(.41,.77,web.b);
      strand+=.38*(1.-smoothstep(.0,.055,abs(fine.w-.5)))*smoothstep(.38,.8,web.g);
      float depth=cloud.g*.58+web.y*.29+fine.x*.13;
      vec2 air=bubbles((inner+flow)*6.6)+.72*bubbles((point+.052*ray+flow*.67)*13.4);
      air*=1.-smoothstep(.005,.023,length(fwidth(gelPoint)));
      float pearl=air.x*(.35+.65*incidence);
      float rim=pow(1.-incidence,2.25);
      float thin=1.-smoothstep(.04,.24,gelPoint.y);
      float foot=smoothstep(.008,.091,gelPoint.y);
      vec3 mass=mix(vec3(.008,.037,.024),vec3(.093,.222,.052),smoothstep(.22,.77,depth));
      mass=mix(mass,vec3(.19,.29,.063),.45*thin+.23*rim);
      mass+=strand*vec3(.09,.13,.025)+pearl*vec3(.38,.48,.21);
      diffuseColor.rgb=mass*(.54+.46*foot)*(1.-.56*air.y);
      float glow=smoothstep(.43,.89,cloud.r)*smoothstep(.23,.77,web.y);
      totalEmissiveRadiance+=vec3(.19,.225,.019)*
        (glow*(.18+.53*height)+.22*strand+.37*pearl)*(.4+.6*foot);
    `)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 film=texture(marbling,point*.57+flow*.52).rgb-.5;
      normal=normalize(normal+.096*film);
    `)
    .replace('#include <opaque_fragment>',`
      // Keep the glancing sky reflection visible on the low-cost renderer
      // too. Scale by the received light to avoid bright edges in the dark.
      vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float sky=smoothstep(-.11,.26,reflection.y+.14*film.x);
      float glint=pow(max(dot(reflection,normalize(vec3(-.7,.77,.22))),0.),38.);
      float fill=clamp(1.7*totalDiffuse.g+.11,.12,.78);
      outgoingLight+=vec3(.65,.87,.97)*fill*(sky*(.074+.58*rim)+.55*glint);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Radius and normalized height from the lifting centre, past an overhang,
// into a thin spreading foot. Each spoke undulates at its own phase.
const profile=[
  [.046,1],[.113,.994],[.191,.97],[.258,.933],[.329,.882],[.389,.826],
  [.443,.764],[.481,.694],[.503,.622],[.506,.562],[.499,.512],
  [.476,.449],[.444,.382],[.434,.311],[.456,.245],[.511,.187],
  [.575,.145],[.633,.111],[.684,.083],[.709,.06],[.719,.037],
  [.704,.014],[.681,.005]
].map(([radius,h])=>({radius,h,edge:1-smoothstep(h,.09,.36),
  middle:4*h*(1-h),lip:smoothstep(h,.008,.08),c:cos(h*4.8),s:sin(h*4.8)}));
const spokes=56,threads=5,sides=8;
const threadProfile=[[0,.003],[.11,.029],[.28,.014],[.53,.011],
  [.69,.013],[.81,.022],[.91,.024],[.98,.016],[1,.002]];
const mantle=1+profile.length*spokes;

function skin() {
  const geometry=new T.BufferGeometry();
  const count=mantle+threads*sides*threadProfile.length+1;
  const position=new T.BufferAttribute(new Float32Array(count*3),3);
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
  const index=[];
  function wrap(start,n,rows) {
    for(let i=start;i<start+n*(rows-1);i++){
      const j=(i-start)%n===n-1?i+1-n:i+1;
      index.push(i,i+n,j,j,i+n,j+n);
    }
  }
  for(let j=0;j<spokes;j++)index.push(0,j+1,(j+1)%spokes+1);
  wrap(1,spokes,profile.length);
  for(let j=0;j<spokes;j++)index.push(count-1,mantle-spokes+(j+1)%spokes,mantle-spokes+j);
  for(let j=0;j<threads;j++){
    const first=mantle+j*sides*threadProfile.length,last=first+sides*(threadProfile.length-1);
    wrap(first,sides,threadProfile.length);
    for(let k=1;k<sides-1;k++)index.push(first,first+k,first+k+1,last,last+k+1,last+k);
  }
  geometry.setIndex(index);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.27,0),1.28);
  return geometry;
}

const rays=Array.from({length:spokes},(_,i)=>{
  const a=tau*i/spokes;
  return {a,x:sin(a),z:cos(a)};
});
const circle=Array.from({length:sides},(_,i)=>[sin(tau*i/sides),cos(tau*i/sides)]);

export const fallenSlime=jelly(new T.Vector2());

export function createSlime(obj) {
  const seed=((obj.id??1)*.618033989%1)*tau;
  const geometry=skin(),clock=new T.Vector2(0,seed),material=jelly(clock);
  const mesh=new T.Mesh(geometry,material),model=new T.Group();
  mesh.castShadow=mesh.receiveShadow=true;
  model.add(mesh);
  const point=geometry.attributes.position;
  const links=new Float32Array(4);
  const stalks=Array.from({length:threads},(_,i)=>({
    ray:Math.floor((i+seed/tau)*spokes/threads),
    speed:.33+.14*sin(seed+i*5.4),
    start:(seed+i*.781)%1
  }));
  let last,phase=seed,pace=0,heading=0,previousFrame;
  function animate(time,walking,speech,frame=obj.frame,framed,context) {
    // Exult's Slime_actor::update_frames encodes adjoining N,E,S,W
    // neighbours in bits 1..4, not a facing or an attack. Keep the skin
    // aligned to the map even as the common actor container turns.
    mesh.rotation.y=-(context?.move?.yaw??0);
    const far=(context?.distance??0)>15;
    const dt=clamp(time-(last??time),0,.12);
    if(far&&last!==undefined&&dt<.064&&frame===previousFrame)return;
    previousFrame=frame;
    // A disabled slime can remain on the map until Exult removes it
    // or it recovers. Let it settle into a shallow pool in the meantime.
    const down=context?.actor?.hp<=0;
    mesh.scale.y=damp(mesh.scale.y,down?.12:1,9,dt);
    if(down&&mesh.scale.y<.125){last=time;return;}
    const move=context?.move;
    const travel=move?.warp?0:(move?.travel??(walking?dt*1.45:0));
    if(travel>0)heading=move?.heading??0;
    pace=damp(pace,travel>0?1:0,10,dt);
    phase+=min(.6,travel*3.1);
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    for(let i=0;i<4;i++){
      const joined=(frame&(2<<i))?1:0;
      links[i]=last===undefined?joined:damp(links[i],joined,10,dt);
    }
    last=time;
    const t=time*(1.33+.19*sin(seed))+phase;
    clock.x=t;
    const pulse=sin(t)*.72+sin(t*2.43+seed)*.28;
    const height=.586+.061*pulse+.047*sin(seed*3)+.045*pace-.15*flinch+.33*wind+.09*thrust;
    const spread=1-.041*pulse+.095*flinch-.09*wind;
    const attack=(move?.yaw??0)+(context?.watch??0);
    const lunge=.49*thrust-.17*wind-.12*flinch;
    const leanX=.076*sin(t*.69+seed)-.083*pace*sin(heading)+lunge*sin(attack);
    const leanZ=.073*cos(t*.79-seed)-.083*pace*cos(heading)+lunge*cos(attack);
    const driftC=cos(t*1.96),driftS=sin(t*1.96);
    point.setXYZ(0,leanX,height,leanZ);
    for(let i=0;i<spokes;i++){
      const {a,x,z}=rays[i];
      const broad=sin(a*3+seed+t*.52),ripple=cos(a*5-t*.69+seed);
      const fold=sin(a*8+t*.91+.63*ripple);
      const toe=.11*broad+.108*ripple+.072*fold+.03*sin(a*13+seed);
      const dome=.119*broad+.057*ripple+.022*fold;
      const stream=sin(a*4+t+seed)*.084+.029*fold;
      const forward=cos(a-heading);
      const bridge=max(links[0]*smoothstep(-z,.84,.998),links[1]*smoothstep(x,.84,.998),
        links[2]*smoothstep(z,.84,.998),links[3]*smoothstep(-x,.84,.998));
      for(let j=0;j<profile.length;j++){
        const {radius,h,edge,middle,lip,c,s}=profile[j];
        const swell=dome+(toe-dome)*edge+stream*middle;
        const drift=.061*forward*pace*(c*driftC+s*driftS);
        let r=radius*(spread+swell+drift);
        r+=(1.039-r)*bridge*edge;
        const y=height*h*(1+.152*middle*broad+.113*middle*fold)+
          .051*edge*bridge*lip;
        point.setXYZ(1+j*spokes+i,x*r+leanX*h*h,y,z*r+leanZ*h*h);
      }
    }
    // Filaments hang from the moving edge. A bulge travels down each
    // thread, thinning its neck, then disappears into the lower meniscus.
    let next=mantle;
    for(const {ray,speed,start} of stalks){
      const i=1+spokes*9+ray,{x,z}=rays[ray];
      const px=point.getX(i)-.012*x,pz=point.getZ(i)-.012*z,py=point.getY(i)+.015;
      const cycle=(time*speed+start)%1;
      const reach=smoothstep(cycle,0,.86);
      const amount=1-smoothstep(cycle,.86,1);
      const landing=1+spokes*17+ray;
      const length=.045+(py-point.getY(landing)-.031)*reach;
      for(const [f,width] of threadProfile){
        const r=width*amount*(1-.48*reach*(1-f))+.0001;
        const slip=f*(.022+.053*reach);
        for(const [sx,sz] of circle)
          point.setXYZ(next++,px+x*slip+sx*r,py-length*f,pz+z*slip+sz*r);
      }
    }
    point.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  model.userData.eyeHeight=.35;
  model.userData.animate=animate;
  model.userData.dispose=()=>{geometry.dispose();material.dispose();};
  animate(0,false,0);
  return model;
}
