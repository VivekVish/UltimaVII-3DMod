import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {forgeCaster} from './fire-isle.js';

// The caster stands in the middle of the floor. The two banks sit on
// either side of the aisle through the hall. Keep all fittings tucked up
// against the lift-five ceiling or flush with the floor beneath them.
const x=2192,z=1525,half=Math.PI/2;
const {sin,cos}=Math;
const bronze=0x985e32,brass=0xe7b968,ebony=0x262129;
const lamps=[
  [-3.8,-2.55,false],[2.85,-2.55,true],
  [-4.35,2.97,false],[4.75,2.97,true]
];

function lantern(b,u,v,water,compact){
  b.origin(u,2.482,v);
  const glass=water?0x4ea9fa:0xff9d45;
  b.tower('forged',ebony,0,-.034,0,1.14,.088,1.14);
  b.tower('brass',bronze,0,-.086,0,1.005,.043,1.005);
  b.tower('forged',ebony,0,-.117,0,.951,.031,.951);
  b.tower('flame',glass,0,-.179,0,.674,.112,.674);
  b.ball('flame',water?0x89d5ff:0xffcb75,0,-.225,0,.66,.25,.66);
  b.tower('brass',brass,0,-.228,0,.721,.029,.721);
  b.tower('brass',bronze,0,-.343,0,.288,.032,.288);
  b.ball('brass',brass,0,-.373,0,.128,.081,.128);
  for(let i=0;i<8;i++){
    const a=i*half*.5,s=sin(a),c=cos(a);
    b.block('brass',bronze,.336*s,-.176,.336*c,.027,.116,.031,0,0,a);
    b.block('brass',bronze,.23*s,-.29,.23*c,.028,.03,.24,0,-.49,a);
    if(compact)continue;
    b.tower('brass',brass,.409*s,-.138,.409*c,.045,.025,.045);
    b.block('brass',bronze,.683*s,-.028,.683*c,.087,.08,.32,0,0,a);
    b.block('flame',glass,.776*s,-.069,.776*c,.056,.011,.056,0,0,a+half*.5);
  }
}

function inlay(b,u,v,r,water,compact){
  b.origin(u,0,v);
  // Enamel and small luminous facets distinguish the fire and water
  // sides even on hardware where the local point lights are disabled.
  const gem=water?0x3485bc:0xd96e22,enamel=water?0x215465:0x762c21;
  const band=b.primitive(new T.RingGeometry(r-.16,r,80));
  const line=b.primitive(new T.RingGeometry(r-.023,r,80));
  band('forged',ebony,0,.013,0,1,1,1,0,-half);
  for(const k of [1,1-.143/r])line('brass',brass,0,.016,0,k,k,1,0,-half);
  for(let i=0;i<24;i++){
    const a=i*half/6,s=sin(a),c=cos(a),p=r-.08,bold=i%3===0;
    if(!bold&&compact)continue;
    if(bold){
      b.panel('brass',bronze,p*s,.018,p*c,.292,.292,1,0,-half,a+half*.5);
      b.panel('forged',enamel,p*s,.021,p*c,.229,.229,1,0,-half,a+half*.5);
      b.triangle('brass',brass,(p-.169)*s,.016,(p-.169)*c,.188,.281,1,0,-half,a);
    }
    b.panel('flame',gem,p*s,.024,p*c,bold?.094:.038,bold?.094:.038,1,0,-half,a+half*.5);
  }
}

function fittings(compact){
  const b=construction();
  for(const [u,v,water] of lamps)lantern(b,u,v,water,compact);
  // Recessed rails join the ceiling roses. The ribs are shallow enough
  // to leave the passage open even for a raised third-person camera.
  b.origin(0,0,0);
  for(const v of [-2.55,2.97]){
    b.block('forged',ebony,-.5,2.47,v,21.84,.05,.254);
    for(const side of [-1,1])b.block('brass',bronze,-.5,2.441,v+side*.088,21.82,.015,.023);
    for(let i=-10;i<=9;i++)b.block('brass',brass,i,2.439,v,.086,.014,.086,0,0,half*.5);
  }
  inlay(b,-7.5,1.5,2.36,false,compact);
  inlay(b,5.5,2,2.42,true,compact);
  inlay(b,-4,-4,1.96,false,compact);
  inlay(b,2.5,-4.5,2.36,true,compact);
  const group=new T.Group();
  group.name='Erethian’s workshop';
  group.position.set(x,0,z);
  for(const batch of b.finish()){
    const mesh=new T.Mesh(batchGeometry(batch),materials()[batch.finish]);
    mesh.receiveShadow=batch.finish!=='flame';
    group.add(mesh);
  }
  return group;
}

// Trace the two original changes to the room. 009A conjures the heavy
// furnishings first, then replaces two temporary objects with tools.
// The second set is portable, so its absence later cannot undo the room.
function installed(objects){
  return objects.some(o=>o.shape===739&&o.x===2186&&o.y===1528&&o.z===0)&&
    objects.some(o=>o.shape===741&&o.x===2196&&o.y===1521&&o.z===0);
}

// Two narrow streams of light coil at Erethian's sides. Each change of
// props sends the sparks across the room in one arc. Keep the silhouette
// of his head clear during close-ups, including the introductory lines.
function spell(compact){
  const count=compact?80:202;
  const geometry=new T.BufferGeometry();
  const seed=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    seed[i*3]=i%2?1:-1;
    seed[i*3+1]=i/count;
    seed[i*3+2]=(i*1.61803399)%1;
  }
  geometry.setAttribute('position',new T.BufferAttribute(seed,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0},age:{value:0},second:{value:false}},
    vertexShader:`
      uniform float clock,age;
      uniform bool second;
      varying vec4 tint;
      void main(){
        float s=position.x,seed=position.y,f=position.z;
        float trail=fract(seed*3.9-clock*.33);
        float a=clock*3.7+f*6.28+trail*5.;
        float wave=clamp((age-.36*seed)*.82,0.,1.);
        float flight=wave*wave*(3.-2.*wave);
        vec3 p=vec3(s*(.39+.095*sin(a)),.79+.64*trail,.22+.11*cos(a));
        float alpha=.68*sin(3.14159*trail)*(.46+.54*f);
        if(seed<.76&&age<1.51){
          vec3 goal=second?vec3(s<0.?-8.45:7.,1.18,2.72):vec3(s<0.?-4.:2.5,.92,-4.);
          p=mix(p,goal,flight);
          p.y+=sin(3.14159*flight)*(.35+.51*f);
          p+=flight*vec3(cos(a)*.62,.37*sin(a),sin(a)*.56);
          alpha=mix(alpha,.84,smoothstep(0.,.34,wave))*(1.-smoothstep(.65,1.,wave));
        }else if(seed<.76)alpha*=smoothstep(1.51,2.,age);
        tint=vec4(s<0.?vec3(2.65,1.01,.29):vec3(.21,1.18,2.65),alpha);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((2.+7.*f*f)*projectionMatrix[1][1]/max(1.,-eye.z),1.8,14.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(tint.rgb,tint.a*r*r);
        #include <colorspace_fragment>
      }`
  });
  const motes=new T.Points(geometry,material);
  motes.name='Conjuring the workshop';
  motes.position.set(x,0,z);
  motes.frustumCulled=false;
  return motes;
}

export function castleWorkshop(parent,compact){
  let present=false,room,motes,stage=0,age=0;
  const bulbs=lamps.map(([u,v])=>new T.Vector3(x+u,1.81,z+v));
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const fire=new T.Vector3(x-.68,1.24,z+.25),water=new T.Vector3(x+.68,1.24,z+.25);
  function survey(state,objects){
    present=!state.map&&Math.abs(state.x-x)<40&&Math.abs(state.y-z)<40&&installed(objects);
  }
  function update(eye,state,t,dt,lights){
    const caster=state.skipLift>0&&forgeCaster(state);
    if(motes)motes.visible=false;
    if(caster){
      const next=!present?0:state.objects.some(o=>o.shape===810&&o.x===2199&&o.y===1528&&o.z===2)?2:1;
      if(!motes&&!reduced?.matches){
        motes=spell(compact);
        parent.add(motes);
      }
      if(next!==stage)age=0;
      stage=next;
      age=stage?Math.min(2,age+dt):2;
      const radiance=reduced?.matches ? .34 : .32+.16*sin(t*3.7)+.63*sin(age*half);
      fire.firePower=water.wispPower=radiance;
      lights.push(fire,water);
      if(motes&&!reduced?.matches){
        motes.visible=true;
        const u=motes.material.uniforms;
        u.age.value=age;
        u.clock.value=t;
        u.second.value=stage===2;
      }
    }else stage=0;
    const visible=present&&!state.map&&state.skipLift>0&&state.z<5&&
      Math.abs(eye.x-x)<29&&Math.abs(eye.z-z)<25;
    if(room)room.visible=visible;
    if(!visible)return;
    if(!room){
      room=fittings(compact);
      parent.add(room);
    }
    for(let i=0;i<bulbs.length;i++){
      const p=bulbs[i],d=p.distanceTo(eye);
      if(d>=13)continue;
      const power=(reduced?.matches ? 1 : .97+.03*sin(t*2.6+i))*(1-T.MathUtils.smoothstep(d,10,13));
      if(lamps[i][2])p.wispPower=12.8*power;
      else p.firePower=14.6*power;
      lights.push(p);
    }
  }
  return {survey,update};
}
