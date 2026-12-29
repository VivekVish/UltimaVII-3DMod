import * as T from 'three';
import {fireNoise} from './firelight.js';

const {cos,sin,exp,min}=Math;
const {smoothstep}=T.MathUtils;
const plasma=new T.Color(0xb084ff),frost=new T.Color(0x9ceaff);
const flame=new T.Color(0xff6b17),gold=new T.Color(0xffce59);

// One instanced draw for the pressure wave, rolling fire and fast streaks.
// The cloud centres spread in 3D. Turn only the small billows towards the
// eye, leaving the wave on the ground and the streaks on their trajectories.
const common=`
  uniform float age,stone,seed,quiet;
  varying vec2 p;
  varying float kind,phase,heat,opacity;
`;
const vertexShader=common+`
  float rand1(float n){return fract(sin(n*31.709+seed)*4375.11);}
  void main(){
    float id=float(gl_InstanceID);
    float u=rand1(id),v=rand1(id+51.),w=rand1(id+105.);
    float a=id*2.39996+seed;
    vec2 dir=vec2(cos(a),sin(a));
    p=uv*2.-1.;
    phase=w*13.;
    float t=age;
    vec3 centre=vec3(0.,mix(.48,.26,stone),0.);
    vec4 eye;
    heat=1.;
    if(id<.5){
      kind=0.;
      float radius=.46+5.1*(1.-exp(-t*3.75));
      eye=modelViewMatrix*vec4(p.x*radius,.105+.12*t,p.y*radius,1.);
      opacity=(1.-quiet)*(1.-smoothstep(.11,.72,t));
    }else if(id<=PUFFS){
      kind=1.;
      t=max(0.,age-.17*w);
      float travel=1.-exp(-6.*t);
      float outer=fract(id*.618);
      float spread=(.28+1.61*outer)*travel;
      float rise=(1.-outer)*travel*mix(1.56,1.07,stone)+t*(.57+v*.86);
      float radius=(.25+travel*(1.11+u*.59)+t*.39)*(1.-.32*outer);
      centre.xz+=dir*spread+vec2(.31,.07)*t*t;
      centre.y+=rise;
      eye=modelViewMatrix*vec4(centre,1.);
      eye.xy+=p*radius*mix(1.,.65,quiet);
      heat=1.-smoothstep(.04,.82+.48*u,t+.22*outer);
      opacity=smoothstep(0.,.085,t)*(1.-smoothstep(.52,2.22+.7*v-.62*stone,t));
    }else if(id<PUFFS+1.5){
      kind=2.;
      eye=modelViewMatrix*vec4(centre,1.);
      eye.xy+=p*(.76+1.92*(1.-exp(-age*9.)));
      eye.z+=.55;
      opacity=(1.-smoothstep(.045,.4,age))*(1.-quiet);
    }else{
      kind=3.;
      t=max(0.,age-w*.11);
      float reach=(1.-exp(-t*4.7))*(2.44+u*3.06);
      vec3 ray=normalize(vec3(dir.x,.07+v*1.43,dir.y));
      vec3 tip=centre+reach*ray;
      tip.y-=t*t*2.2;
      vec3 tail=centre+(reach*max(0.,t*1.65-.26))*ray;
      tail.y-=t*t*1.64;
      vec4 end=modelViewMatrix*vec4(tip,1.);
      vec4 start=modelViewMatrix*vec4(tail,1.);
      eye=mix(start,end,uv.x);
      vec2 axis=end.xy-start.xy;
      float width=mix(.055,.17,stone)*(.52+u*.62);
      eye.xy+=vec2(-axis.y,axis.x)*inversesqrt(dot(axis,axis)+.00001)*width*p.y;
      opacity=(1.-quiet)*smoothstep(0.,.06,t)*(1.-smoothstep(.16,.5+v*.23,t));
    }
    if(opacity<=.002)eye=vec4(0.,0.,1.,1.);
    opacity*=smoothstep(.2,1.12,-eye.z);
    gl_Position=projectionMatrix*eye;
  }
`;
const fragmentShader=common+`
  uniform sampler2D eddies;
  void main(){
    if(opacity<=.002)discard;
    float r=length(p);
    vec3 hot=mix(vec3(5.2,.91,.027),vec3(1.09,.41,5.),stone);
    vec3 col;
    float alpha=opacity;
    if(kind<.5){
      // A thin leading edge with a wider wake of kicked-up dust.
      float grain=texture2D(eddies,p*.083+seed).r;
      float d=r-.87+(grain-.5)*mix(.13,.049,stone);
      float front=exp(-abs(d)*mix(46.,85.,stone));
      col=mix(vec3(.85,.48,.17)+hot*front*.36,hot*(.43+front*1.35),stone);
      alpha*=front*mix(grain,.85,stone)+.47*(1.-smoothstep(.0,.19,abs(d)))*grain;
    }else if(kind<1.5){
      vec2 q=p*.035+phase-vec2(.001,.019)*age;
      vec3 wind=texture2D(eddies,q).rgb-.5;
      q+=wind.xy*.015;
      float rolling=texture2D(eddies,q*2.3).g-.5;
      float detail=texture2D(eddies,q*5.2-wind.yz*.025).b-.5;
      float n=wind.z+.54*rolling+.29*detail;
      float body=.73-r+.37*n;
      float light=heat+.56*n-.49*r;
      vec3 soot=mix(vec3(.027,.022,.024),vec3(.23,.208,.18),clamp(.48+.5*p.y+.46*n,0.,1.));
      soot=mix(soot,vec3(.035,.017,.092)+.085*(n+.52),stone);
      vec3 edge=mix(vec3(1.7,.053,.004),vec3(.27,.016,1.82),stone);
      vec3 core=mix(vec3(6.,3.5,.71),vec3(1.85,3.4,6.),stone);
      col=mix(soot,edge,smoothstep(.22,.54,light));
      col=mix(col,hot,smoothstep(.46,.81,light));
      col=mix(col,core,smoothstep(.72,1.12,light));
      alpha*=smoothstep(-.15,.33,body)*(1.-smoothstep(.75,1.,r))*
        (.53+.34*heat-.18*stone);
    }else if(kind<2.5){
      float flare=exp(-abs(p.y)*47.-abs(p.x)*3.2);
      col=hot+vec3(3.7,4.8,4.3)*exp(-12.*r*r);
      alpha*=min(1.,1.5*exp(-7.*r*r)+flare)*(1.-smoothstep(.62,1.,r));
    }else{
      float x=p.x*.5+.5;
      float fold=texture2D(eddies,vec2(x*.076,phase)).r-.5;
      float d=abs(p.y+stone*fold*1.28);
      float width=.07+.34*fwidth(p.y);
      float line=exp(-d/width)*.07/width;
      col=hot+mix(vec3(3.,1.,.2),vec3(3.,5.,6.),stone)*line;
      alpha*=smoothstep(0.,.32,x)*(1.-smoothstep(.89,1.,x))*(line+.22*exp(-d*3.));
    }
    gl_FragColor=vec4(col*mix(1.,.42,quiet),min(1.,alpha));
    #include <colorspace_fragment>
  }
`;

function plume(compact){
  const puffs=compact?9:17;
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
  geometry.instanceCount=puffs+2+(compact?15:31);
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},seed:{value:0},stone:{value:0},quiet:{value:0},eddies:{value:fireNoise()}},
    defines:{PUFFS:puffs+'.0'},vertexShader,fragmentShader,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    // Accumulate coverage above the opaque landscape's alpha of one.
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.SrcAlphaFactor,blendDstAlpha:T.OneFactor
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Explosion';
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),10);
  mesh.renderOrder=1;
  return mesh;
}

// Tumbling pieces are solid so their silhouettes cut through the light.
// Stretch and taper the broken staves, split the rock into uneven facets.
function fragments(rock){
  const g=rock?new T.OctahedronGeometry(1):new T.BoxGeometry(1,2,1);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x*(1-.4*y)+.26*y,y+.22*x-.19*z,z+.23*x);
  }
  g.computeVertexNormals();
  const material=new T.MeshStandardMaterial({
    color:rock?0x271e40:0x8e4c21,roughness:rock?.23:.78,metalness:rock?.47:0
  });
  return {geometry:g,material,name:rock?'Blackrock shards':'Keg splinters'};
}

const part=new T.Object3D();
function scatter(e,age,dot){
  const {rock,seed,mesh,pieces}=e;
  const origin=mesh.position,h=rock?.26:.48;
  let count=0;
  for(let i=0;i<e.count;i++){
    const t=age-(i%7)*.019;
    if(t<=0)continue;
    const a=i*2.39996+seed;
    const speed=3.32+1.65*sin(4.3*i+seed);
    const rise=5.15+2.59*cos(16.8*i+seed);
    const y=h+rise*t-5.88*t*t;
    if(y<0)continue;
    const r=.21+speed*(1-exp(-1.73*t));
    const size=(.12+.068*sin(i*53))*min(1,y*3);
    part.position.set(cos(a)*r,y,sin(a)*r);
    part.rotation.set(a+speed*t*2.7,rise*t*1.6,3*i-t*7.6);
    part.scale.set(size*(rock?.69:.31),size*(rock?1.23:1.56),size*(rock?.42:.19));
    part.updateMatrix();
    pieces.setMatrixAt(count++,part.matrix);
  }
  pieces.count=count;
  pieces.instanceMatrix.needsUpdate=true;
  pieces.visible=count>0;
  // Light cinders drift longer than the heavy pieces. Use the shared
  // additive particle batch so simultaneous detonations stay bounded.
  for(let i=0;i<e.count*3;i++){
    const t=age-.023*(i%16);
    if(t<=0)continue;
    const a=seed+i*2.39996,s=sin(19*i);
    const r=(2.46+1.86*s)*(1-exp(-3.3*t));
    const y=h+t*(2.81+2.44*cos(i*7.3)-1.82*t);
    if(y<0)continue;
    const power=(1-smoothstep(t,.52,1.92))*min(1,y*4)*(.72+.28*sin(14*t+i));
    dot(origin.x+cos(a)*r,origin.y+y,origin.z+sin(a)*r,
      rock?(i%3?plasma:frost):(i%4?flame:gold),.065+.042*s,3.6*power);
  }
}

export function explosions(scene,compact){
  const pool=[],stock={},limit=compact?4:8;
  function hide(e){
    e.mesh.visible=e.pieces.visible=e.live=false;
  }
  return {
    get active(){return pool.some(e=>e.live);},
    clear(){pool.forEach(hide);scene.userData.blasting=false;},
    add(shape,x,y,z,start,quiet=false){
      const rock=shape===914;
      if(!rock&&shape!==704)return;
      const parts=stock[shape]??=fragments(rock);
      let e=pool.find(e=>!e.live);
      if(!e&&pool.length===limit)e=pool.reduce((a,b)=>a.start<b.start?a:b);
      if(!e){
        const pieces=new T.InstancedMesh(parts.geometry,parts.material,compact?12:26);
        pieces.boundingSphere=new T.Sphere(new T.Vector3(),6);
        pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
        e={mesh:plume(compact),pieces,count:pieces.count};
        scene.add(e.mesh,pieces);
        pool.push(e);
      }
      const seed=(x*1.318+y*3.19+start)%6.28;
      Object.assign(e,{rock,seed,start,quiet,live:true});
      Object.assign(e.pieces,parts);
      e.mesh.position.set(x,z*.5,y);
      e.pieces.position.copy(e.mesh.position);
      e.mesh.visible=e.pieces.visible=false;
      const u=e.mesh.material.uniforms;
      u.seed.value=seed;
      u.stone.value=+rock;
      u.quiet.value=+quiet;
    },
    draw(state,time,glow,dot){
      scene.userData.blasting=false;
      for(const e of pool){
        if(!e.live)continue;
        const t=time-e.start;
        if(t>3.1){hide(e);continue;}
        e.mesh.visible=t>=0&&!state.wizardEye;
        e.pieces.visible=false;
        if(!e.mesh.visible)continue;
        scene.userData.blasting=true;
        e.mesh.material.uniforms.age.value=t;
        if(!e.quiet&&t<2)scatter(e,t,dot);
        const power=(e.quiet?3:18)*(1-smoothstep(t,.06,.91));
        if(power>glow.spellPower){
          glow.copy(e.mesh.position);
          glow.y+=.86+.48*t;
          glow.spellTint=e.rock?plasma:flame;
          glow.spellPower=power;
        }
      }
    }
  };
}
