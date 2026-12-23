import * as T from './lib/three.module.min.js';
import {batchGeometry,construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {hearth,hearthFire} from './arch-hearth.js';
import {smithy} from './arch-smithy.js';
import {caddellite} from './arch-caddellite.js';
import {caddelliteHelm} from './caddellite-helm.js';
import {caddelliteMetal} from './caddellite-metal.js';
import {firelight,contactBurst} from './firelight.js';
import {quenchWater} from './quench-water.js';

// Match the narrator's three beats in the successful exchange. Quantities,
// refusal, measurements and the transfer itself still belong to usecode.
export function forgingCue({active,face,line,choosing,lookAround}){
  if(!active||face!==87||!line||choosing||lookAround)return;
  if(line.includes('softens the ore'))return 'heat';
  if(line.includes('molds it into shape'))return 'strike';
  if(line.includes('helmets in water'))return 'steam';
}

function model(draw){
  const b=construction(),group=new T.Group();
  draw(b);
  for(const batch of b.finish()){
    if(batch.finish==='shadow'||batch.finish==='mineralWash')continue;
    group.add(new T.Mesh(batchGeometry(batch),materials()[batch.finish]));
  }
  return group;
}

// Keep the jaws at the hot edge and extend both handles beyond the
// frame. The pivot, the jaws and the workpiece move as one when dipped.
function pincers(width){
  return model(b=>{
    function bar([x,y,z],[a,c,d],size){
      const dx=a-x,dy=c-y,dz=d-z;
      b.beam('forged',0x625c57,(x+a)/2,(y+c)/2,(z+d)/2,Math.hypot(dx,dy,dz)+.018,size,size,
        Math.atan2(dy,Math.hypot(dx,dz)),0,Math.atan2(-dz,dx));
    }
    for(const side of [-1,1]){
      const tip=[-width+.028,side*.019,.015],bend=[-width-.058,side*.038,0];
      const pivot=[-width-.208,0,side*.016];
      bar(tip,bend,.026);
      bar(bend,pivot,.035);
      bar(pivot,[-width-1.48,-side*.116,side*.143],.037);
    }
    b.cylinder('forged',0x615c5a,-width-.208,0,0,.077,.08,.077,0,Math.PI/2);
    b.tower('brass',0xb48960,-width-.208,0,.044,.048,.018,.048,0,Math.PI/2);
  });
}

// Iron scale darkens the outer rim and flakes off under the hammer.
// Bake small dents and colour variation in local space once per blank.
function heatScale(geometry){
  const p=geometry.attributes.position,paint=[],tint=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const mottling=Math.sin(x*75+Math.sin(160*z))*Math.cos(z*72-y*64);
    const scale=2*((Math.sin(x*1253+y*277+z*489)*387.421)%1)**2-.59;
    const ribs=Math.cos(Math.atan2(z,x)*12+y*4);
    const heat=Math.min(1,Math.max(0,Math.hypot(x,z)*-3.1+y*1.4+.62+
      .16*mottling+.12*scale+.104*ribs-.25*(scale<-.63)));
    const dent=1+.002*scale+.009*mottling+.014*ribs;
    p.setXYZ(i,x*dent,y*(1+.005*scale),z*dent);
    tint.setRGB(.021+1.41*heat*heat,.012+.51*heat**5,.013+.06*heat**7);
    paint.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(paint,3));
  geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({color:0x5e5359,metalness:.58,roughness:.52,vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance+=vColor.rgb;');
  };
  return new T.Mesh(geometry,material);
}

// The world effects are sized for a distant view of the workshop. Up
// close use narrow incandescent trails tangent to each fragment's arc.
function scaleSparks(){
  const g=new T.BufferGeometry(),n=64;
  const pos=new T.BufferAttribute(new Float32Array(n*9),3);
  const color=new T.BufferAttribute(new Float32Array(n*9),3);
  g.setAttribute('position',pos);
  g.setAttribute('color',color);
  const burst=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
  burst.frustumCulled=false;
  burst.userData.update=()=>{
    const age=burst.userData.age;
    burst.visible=age<.59;
    if(!burst.visible)return;
    for(let i=0;i<n;i++){
      const seed=(i*.61803)%1,a=i*2.39996;
      const speed=.53+((i*.371)%1)*2.44;
      const t=Math.max(0,age-.038*seed);
      const vx=Math.cos(a)*speed,vz=Math.sin(a)*speed,vy=.19+seed*2.1;
      const x=vx*t,y=t*(vy-4.905*t),z=vz*t;
      const w=.00084+.0012*seed;
      const fade=(1-ease(t,.07+.14*seed,.38+.21*seed))*ease(y,-.23,-.124);
      const trail=.006+.02*seed;
      const j=i*3;
      pos.setXYZ(j,x-w*(vy-9.81*t),y+w*vx,z);
      pos.setXYZ(j+1,x+w*(vy-9.81*t),y-w*vx,z);
      pos.setXYZ(j+2,x-trail*vx,y-trail*(vy-9.81*t),z-trail*vz);
      color.setXYZ(j,1.5*fade,fade*.89,fade*.47);
      color.setXYZ(j+1,1.3*fade,.48*fade,.07*fade);
      color.setXYZ(j+2,.4*fade,.042*fade,.002*fade);
    }
    pos.needsUpdate=color.needsUpdate=true;
  };
  return burst;
}

function wornSteel(){
  const metal=new T.MeshStandardMaterial({vertexColors:true,color:0x968780,roughness:.47,metalness:.72});
  metal.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facePos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfacePos=position;');
    shader.fragmentShader='varying vec3 facePos;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
        vec2 st=facePos.xz;
        float grain=fract(sin(dot(floor(st*522.),vec2(19.62,75.93)))*1992.);
        float stroke=sin(st.y*1321.+13.*sin(st.x*30.)+grain*.61);
        float wear=smoothstep(.34,.5,facePos.y)*(.32+.68*abs(normal.y));
        float radial=length(st-vec2(.032,0.));
        reflectedLight.directSpecular*=.85+.25*grain+.15*stroke;
        totalEmissiveRadiance+=vec3(.054,.074,.103)*wear*(.47+.21*stroke+.41*grain);
        totalEmissiveRadiance+=vec3(.41,.066,.014)*exp(-10.*abs(radial-.214))*wear*
          smoothstep(.169,.207,radial)*(.75+.43*grain+.08*stroke);
      `);
  };
  return metal;
}

function build(world,compact){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(37,1,.03,12);
  scene.background=new T.Color(0x100c0a);
  scene.environment=world.environment;
  scene.environmentIntensity=.43;
  scene.fog=new T.FogExp2(0x170d0b,.29);
  const light=new T.PointLight(0xff7a32,2.6,3.6);
  const rim=new T.DirectionalLight(0xd4eaff,3.15);
  rim.position.set(1,2,-1.3);
  scene.add(light,rim,new T.HemisphereLight(0xffe2bf,0xb48d74,1.03));
  scene.add(model(b=>{
    for(let j=0;j<10;j++)for(let i=-4;i<=4;i++){
      const color=[0x614c42,0x463733,0x504541,0x514139][(i+4+j*3)%4];
      b.box('stone',color,i*.649+(j%2)*.324,.146+j*.282,-1.59,.644,.278,.381);
    }
    b.box('wood',0x583821,0,-.12,0,5,.24,4);
  }));

  const fire={shape:739,frame:3},flames=firelight(hearthFire(fire),compact);
  const pit=model(b=>hearth(b,fire));
  pit.add(flames);
  const ore=model(b=>caddellite(b,{shape:728,frame:0}));
  ore.scale.setScalar(1.36);
  const coalGrip=pincers(.24);
  coalGrip.position.y=.12;
  ore.add(coalGrip);
  pit.add(ore);

  const anvil=model(b=>smithy(b,{shape:991,frame:0}));
  anvil.children.find(o=>o.material===materials().forged).material=wornSteel();
  anvil.position.y=.33;
  const crown=heatScale(new T.SphereGeometry(.173,192,72,0,Math.PI*2,0,Math.PI/2));
  crown.position.set(.032,.5,0);
  const collar=heatScale(new T.TorusGeometry(.172,.012,16,152).rotateX(Math.PI/2));
  collar.position.set(.032,.512,0);
  const grip=pincers(.17);
  grip.position.set(.032,.523,0);
  const hammer=model(b=>{
    b.beam('wood',0xab7443,.695,0,0,1.47,.057,.052);
    b.beam('forged',0x45404a,0,0,0,.137,.258,.131);
    b.beam('forged',0x918b87,0,-.118,0,.151,.051,.143);
    b.tower('forged',0x786e61,0,.151,0,.114,.087,.121);
    for(const x of [.075,.126])b.beam('brass',0xaf7c46,x,0,0,.023,.068,.066);
  });
  const sparks=scaleSparks();
  anvil.add(grip,crown,collar,hammer,sparks);

  const bath=model(b=>smithy(b,{shape:719,frame:3}));
  const hat=new T.Mesh(caddelliteHelm(),caddelliteMetal());
  const tongs=pincers(.123);
  tongs.position.y=.008;
  hat.add(tongs);
  hat.rotation.y=-.36;
  const steam=contactBurst('steam');
  steam.position.set(0,.824,.074);
  const water=quenchWater(hat,world);
  bath.children.find(o=>o.material===materials().polished).material=water.material;
  bath.add(hat,steam);
  scene.add(pit,anvil,bath);
  return {scene,lens,light,pit,flames,ore,anvil,crown,hammer,sparks,bath,hat,steam,water};
}

const ease=T.MathUtils.smoothstep;
// A broad lift, a faster downswing, then a short rebound. Stop after
// the last blow even if the reader pauses on this line indefinitely.
const blows=[.44,1.23,2.02];
export function strokeAt(t){
  const count=blows.filter(x=>x<=t).length;
  const since=t-(blows[count-1]??0);
  const lift=count===0?1:ease(since,.045,.443);
  const rebound=count===0?0:.128*Math.sin(Math.min(1,since/.185)*Math.PI);
  return {count,angle:rebound+lift*(count===3?.245:.48*(1-ease(t,blows[count]-.27,blows[count])))};
}

export function createForging(renderer,world,compact){
  let kit,serial,start,hits;
  function reset(){
    if(serial!=null)delete renderer.domElement.dataset.forging;
    serial=undefined;
  }
  function draw(dialogue,time,aspect,reduced,sound){
    const cue=forgingCue(dialogue);
    if(!cue){reset();return false;}
    kit??=build(world,compact);
    const {scene,lens,light,pit,flames,ore,anvil,crown,hammer,sparks,bath,hat,steam,water}=kit;
    if(serial!==dialogue.lineId){
      renderer.domElement.dataset.forging=cue;
      serial=dialogue.lineId;start=time;hits=0;
      sparks.userData.age=steam.userData.age=Infinity;
    }
    const t=reduced?3:time-start;
    const distance=Math.max(1,1.08/aspect);
    const event=(type,burst,age)=>{
      if(!reduced){
        if(age!=null)burst.userData.age=age;
        if(burst.userData.age===0)sound.event={type,level:.73,pan:0};
      }
      burst.userData.update(0);
    };
    lens.aspect=aspect;
    lens.updateProjectionMatrix();
    pit.visible=cue==='heat';
    anvil.visible=cue==='strike';
    bath.visible=cue==='steam';
    sound.fire=pit.visible?.89:.29;
    sound.pan=0;sound.event=null;
    if(pit.visible){
      const lower=ease(t,0,1.18);
      ore.position.set(.02,1.24-.295*lower,.28);
      ore.rotation.z=.12-.22*lower;
      flames.userData.update(t+8,.69+.29*lower);
      light.position.set(-.18,1.17,.63);
      light.intensity=2.3+.17*Math.sin(16*t)+.8*lower;
      lens.position.set(.52,1.89,1.48+.45*distance-.117*ease(t,0,3));
      lens.lookAt(0,.971,.19);
    }else if(anvil.visible){
      const {angle,count}=strokeAt(t);
      const height=.173-count*.009;
      crown.scale.y=height/.173;
      // Rotate about the offscreen wrist. At zero angle the face of
      // the hammer touches the crown, exactly where the sparks start.
      hammer.rotation.z=-angle;
      hammer.position.set(.032+.82*(1-Math.cos(angle)),.644+height+.82*Math.sin(angle),0);
      sparks.position.set(.032,.5+height,.04);
      if(count>hits){
        event('strike',sparks,0);hits=count;
      }else event('strike',sparks,count?t-blows[count-1]:undefined);
      light.position.set(-.1,1.09,.26);
      light.intensity=1.28+(count?1.71*Math.exp(-19*(t-blows[count-1])):0);
      lens.position.set(.39,1.34,1.62*distance);
      lens.lookAt(.02,.951,0);
    }else{
      const dip=ease(t,.09,.81),rise=ease(t,1.06,2.31);
      hat.position.set(0,1.15-.467*dip+.399*rise,.012);
      hat.rotation.z=.1-.31*dip+.27*rise;
      if(t>=.47&&!hits){
        event('steam',steam,0);hits=1;
      }else event('steam',steam,hits?t-.47:undefined);
      light.position.set(.45,1.53,.423);
      light.intensity=1.34;
      lens.position.set(.24,1.74,1.42*distance);
      lens.lookAt(0,.852+.133*rise,0);
    }
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=true;
      if(bath.visible)water.update(renderer,lens,t);
      renderer.render(scene,lens);
    }finally{renderer.autoClear=clear;}
    return true;
  }
  return {draw,reset};
}
