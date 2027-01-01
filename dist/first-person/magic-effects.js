import * as T from 'three';
import {missiles} from './missiles.js';
import {explosions} from './explosions.js';

const {sin,cos,PI}=Math;
const mint=new T.Color(0x49ffb5),gold=new T.Color(0xffbd42),ice=new T.Color(0x69d8ff);
const rose=new T.Color(0xff5066),violet=new T.Color(0x9767ff),ivory=new T.Color(0xffedbe);
function affinity(id) {
  if([0,8,9,15,20,25,44,63,68].includes(id))return mint;
  if([4,6,12,13,17,19,21,27,56].includes(id))return gold;
  if([18,24,36,46,48,50,51,58,64,70].includes(id))return rose;
  if([1,2,7,11,14,22,23,29,45,67,71].includes(id))return ice;
  return violet;
}

// USECODE 301 sends sprite 3 nine times on the same tile. Render a
// single spreading cloud from the first callback for each location.
function smokeClouds(scene,compact){
  const events=[],perCloud=compact?16:29,capacity=4;
  const geo=new T.BufferGeometry();
  const centres=new T.BufferAttribute(new Float32Array(capacity*perCloud*3),3);
  const mist=new T.BufferAttribute(new Float32Array(capacity*perCloud*3),3);
  geo.setAttribute('position',centres);
  geo.setAttribute('mist',mist);
  const pixelHeight={value:1};
  const clouds=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{pixelHeight},transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 mist;
      uniform float pixelHeight;
      varying vec2 swirl;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=min(320.,pixelHeight*.5*projectionMatrix[1][1]*mist.x/max(.15,-eye.z));
        swirl=vec2(mist.y*smoothstep(.12,.57,-eye.z),mist.z);
      }`,
    fragmentShader:`
      varying vec2 swirl;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float t=swirl.y;
        float d=dot(p,p);
        p+=.11*sin(5.*p.yx+t)+.057*cos(p.yx*12.-t*.9);
        float body=1.-smoothstep(.04,.93,dot(p,p)+.045*sin(21.*p.x+t)*cos(18.*p.y-t));
        float alpha=swirl.x*body*(1.-smoothstep(.7,1.,d));
        vec3 tint=mix(vec3(.074,.085,.072),vec3(.46,.43,.34),clamp(.57-p.y*.37+.16*cos(t),0.,1.));
        gl_FragColor=vec4(tint,alpha);
      }`
  }));
  clouds.frustumCulled=clouds.visible=false;
  clouds.name='Drifting smoke';
  scene.add(clouds);
  // Sample the same expanding plume that is on screen. Scene-local so
  // the inventory preview and a newly loaded map never inherit smoke.
  const plume=scene.userData.smoke={
    time:0,
    at({x,y,z}){
      let density=0;
      for(const e of events){
        const t=plume.time-e.start;
        const d=Math.hypot(x-e.x,z-e.z,.72*(y-e.y-.68*t));
        const front=4.15*(1-Math.exp(-2.8*t));
        density=Math.max(density,(1-T.MathUtils.smoothstep(d,.04,front+.05))*
          T.MathUtils.smoothstep(t,0,.19)*(1-T.MathUtils.smoothstep(t,1.52,3.1)));
      }
      return density;
    }
  };
  return {
    add(x,y,z,start){
      if(events.some(e=>e.x===x&&e.y===y&&e.z===z&&Math.abs(e.start-start)<.05))return;
      if(events.length===capacity)events.shift();
      events.push({x,y,z,start});
    },
    clear(){events.length=0;clouds.visible=false;},
    draw(time,height){
      plume.time=time;
      if(!events.length)return;
      let n=0;
      for(let j=events.length-1;j>=0;j--){
        const e=events[j],age=time-e.start;
        if(age>=3.15){events.splice(j,1);continue;}
        for(let i=0;i<perCloud;i++){
          const u=(age-(i%6)*.064)/(2.22+.13*(i%5));
          if(u<=0||u>=1)continue;
          const a=i*2.39996+u*.37,r=(1-Math.exp(-u*6))*(.54+(i%7)*.32);
          const rise=.13+u*(.96+(i%9)*.23);
          centres.setXYZ(n,e.x+r*cos(a)+u*.24,e.y+rise,e.z+r*sin(a));
          mist.setXYZ(n++,.43+1.51*Math.sqrt(u),.41*Math.min(1,u*11)*(1-u)**2,i*4.2+u*4.);
        }
      }
      clouds.visible=n>0;
      geo.setDrawRange(0,n);
      pixelHeight.value=height;
      centres.needsUpdate=mist.needsUpdate=true;
    }
  };
}

export function spellGesture(age){
  if(!(age>=0&&age<1.14))return null;
  const {smoothstep}=T.MathUtils;
  const raise=smoothstep(age,0,.31)*(1-smoothstep(age,.71,1.14));
  return {raise,extend:raise*smoothstep(age,.29,.58)};
}

// One draw call for every visible spell. Scripted bursts stay on the map.
// In chase view the cast follows the bones, never the camera perspective.
export function magicEffects(scene,camera,renderer,compact) {
  const flights=missiles(scene,compact);
  const smoke=smokeClouds(scene,compact);
  const blasts=explosions(scene,compact);
  const limit=compact?640:1536;
  const geometry=new T.BufferGeometry();
  function buffer(name,width) {
    const a=new T.BufferAttribute(new Float32Array(limit*width),width);
    geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const xyz=buffer('position',3),ink=buffer('radiance',3),scale=buffer('diameter',1);
  const screen={value:1};
  const particles=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{screen},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 radiance;
      attribute float diameter;
      uniform float screen;
      varying vec3 tint;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(screen*projectionMatrix[1][1]*diameter/max(.12,-p.z),1.,110.);
        tint=radiance;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float rays=exp(-95.*abs(p.x*p.y)-5.*r);
        float glow=exp(-6.*r)*.25+exp(-45.*r)*.57;
        gl_FragColor=vec4(tint*(glow+rays*.32+exp(-180.*r)*1.8),1.);
      }`
  }));
  particles.frustumCulled=false;
  particles.visible=false;
  scene.add(particles);
  const v=new T.Vector3(),events=[];
  const glow=new T.Vector3();
  glow.spellTint=ivory;
  glow.spellPower=0;
  let count=0,previousHp,previousMap,recent;
  function dot(x,y,z,color,radius,power) {
    if(count>=limit||power<=0)return;
    xyz.setXYZ(count,x,y,z);
    ink.setXYZ(count,color.r*power,color.g*power,color.b*power);
    scale.setX(count++,radius);
  }
  // A short, low arc on each side of the reticle leaves the target
  // readable. The gesture signals casting, not whether a target was hit.
  function flourish(age,color,healing) {
    const width=Math.min(1,camera.aspect*.78);
    for(let side=-1;side<=1;side+=2)for(let i=0;i<76;i++){
      const t=age-i*.004;
      if(t<0||t>=1)continue;
      const shimmer=.7+.3*sin(i*13.4+t*12);
      const fade=sin(t*PI)*shimmer;
      const a=t*4.1+i*.018,r=(.23+.008*(i%9))*(healing?1.17:1);
      const x=(.55+cos(a)*r+.034*sin(i*12.3))*width;
      const y=healing?t*1.35-.65:-.65+.93*t+sin(a)*.18;
      const depth=.92+t*.27+sin(i*3.27)*.09;
      v.set(side*x,y,-depth).applyQuaternion(camera.quaternion).add(camera.position);
      dot(v.x,v.y,v.z,i%5?color:ivory,(i%7===0?.074:.022+i%6*.004),fade*2);
    }
  }
  function conjure(e,age,hero,hands){
    const root=hero.model.position;
    const yaw=hero.model.rotation.y,dx=sin(yaw),dz=cos(yaw);
    const strength=T.MathUtils.smoothstep(age,.04,.27)*(1-T.MathUtils.smoothstep(age,.51,1.2));
    if(strength>glow.spellPower){
      glow.lerpVectors(hands[0],hands[1],.65);
      glow.y+=.23;
      glow.spellTint=e.color;
      glow.spellPower=strength;
    }
    for(let side=0;side<2;side++){
      const h=hands[side],sign=side?1:-1;
      if(!e.healing)dot(h.x,h.y,h.z,e.color,.48,2.3*strength);
      for(let i=0;i<78;i++){
        const t=age-i*.0038;
        if(t<=0||t>=1)continue;
        const phase=sign*2.4+i*2.39996+t*6.1;
        const fade=sin(PI*t)*(.68+.32*sin(i*4.17+age*15));
        const size=i%8===0?.16:.056+.012*(i%5);
        if(e.healing){
          // Only a confirmed health increase creates this rising spiral.
          const a=sign*PI/2+t*5.1+i*.022,r=.46+.13*sin(i*3.47)+.15*sin(PI*t);
          dot(root.x+r*cos(a),root.y+.1+2.05*t,root.z+r*sin(a),i%7?mint:ivory,size,fade*2.1);
        }else{
          const release=T.MathUtils.smoothstep(t,.31,.98);
          const depth=.07+release*(.23+(i%11)*.044)+.072*sin(phase*1.3);
          const spread=(.055+.14*(i%9)/8)*(1+.55*release);
          const across=spread*cos(phase)+sign*release*.16;
          dot(h.x+dx*depth+dz*across,h.y+spread*sin(phase)+.42*release,
              h.z+dz*depth-dx*across,i%5?e.color:ivory,size,fade*2.4);
        }
      }
    }
  }
  function fireworks(e,t) {
    // Three timed blossoms from the single original Fireworks callback.
    for(let j=0;j<3;j++) {
      const life=t-j*.31;
      if(life<0||life>=1.44)continue;
      const color=[gold,rose,ice][j];
      for(let i=0;i<68;i++) {
        const az=i*2.39996+j,dy=(i+.5)/34-1,r=Math.sqrt(1-dy*dy);
        for(let k=0;k<(compact?3:6);k++) {
          const u=life-k*.022;
          if(u<0)continue;
          const radius=(1-Math.exp(-u*2.55))*(1.2+.19*sin(i*15));
          const x=e.x+(j-1)*.65+cos(az)*radius*r;
          const y=e.y+2.22+.3*j+radius*dy+.41*u-.94*u*u;
          const z=e.z+sin(az)*radius*r;
          const power=Math.min(1,(1.44-u)*1.7)*(.79+.21*sin(i*13+u*32));
          dot(x,y,z,i%6?color:ivory,k?.066:.153,power*(k?.75/k:4.5));
        }
      }
    }
  }
  function marker(e,t) {
    const fade=sin(PI*t/2);
    for(let i=0;i<96;i++) {
      const a=t*3+i*PI/48,r=.62+.045*sin(t*5);
      dot(e.x+r*cos(a),e.y+.32+.85*((t+i/12)%1),e.z+r*sin(a),
        e.id===16?gold:rose,.095,fade*1.7);
    }
  }
  // Lord British's award (0417) calls sprite 7 one tile northwest of
  // the Avatar. Keep the light on the recipient, including in chase view.
  function blessing(e,age){
    const power=sin(PI*age/e.duration);
    if(glow.spellPower<power*2){
      glow.set(e.x,e.y+1.45,e.z);
      glow.spellPower=power*2;
      glow.spellTint=gold;
    }
    for(let i=0;i<(compact?90:166);i++){
      const t=age/e.duration*1.43-(i%19)*.023;
      if(t<=0||t>=1)continue;
      const angle=i*2.39996+t*1.87;
      const radius=.62+.29*sin(t*PI)+.12*sin(i*14+t);
      dot(e.x+radius*cos(angle),e.y+2.34*t,e.z+radius*sin(angle),
        i%4?gold:ivory,i%9?.072:.15,power*sin(PI*t)*2.8);
    }
  }
  // Threads lift out of the water. At the bed they contract around
  // the iron ribs, following the long axis of the cage.
  function bind(e,age){
    const t=age/e.duration,fade=sin(t*PI);
    if(glow.spellPower<fade*2.3){
      glow.set(e.x,1.58+.47*fade,e.z);
      glow.spellPower=fade*2.3;
      glow.spellTint=ice;
    }
    for(let j=0;j<7;j++)for(let i=0;i<(compact?24:42);i++){
      const p=t*1.51-i*.009-(j%3)*.078;
      if(p<0||p>1)continue;
      const angle=j*2.4+p*4.9;
      const r=e.well?1.45*(1-p)+.08:1.38-.66*p;
      const x=e.x+cos(angle)*r;
      const y=e.well?.84+1.76*p:1.07+.81*sin(PI*p)+.26*cos(angle*2);
      const z=e.z+sin(angle)*r*(e.well?1:2.05);
      dot(x,y,z,j%3?ice:ivory,i?.075:.18,fade*sin(PI*p)*(i?1-i/45:3));
    }
  }
  function releaseSpirits(e,age){
    const fade=sin(PI*age/e.duration);
    glow.set(167,1+age*.83,1363);
    glow.spellPower=fade*4;
    glow.spellTint=ice;
    for(let j=0;j<19;j++){
      const a=j*2.4;
      for(let k=0;k<(compact?28:50);k++){
        const t=(age-j*.084-k*.012)/2.09;
        if(t<0||t>=1)continue;
        const r=.29+.46*sin(a+2.4*t)+3.55*t*t;
        const x=167+r*cos(a+t*3.3),z=1363+r*sin(a+t*3.3);
        const y=.67+1.76*t+2.75*t*t+.17*sin(a+t*4.2);
        dot(x,y,z,j%4?ice:ivory,k?.142-k*.002:.41,
          Math.min(1,t*7,(1-t)*4)*(k?1.2-k*.023:4.4));
      }
    }
  }
  function enqueue(e) {
    if(events.length>=18)events.shift();
    events.push(e);
  }
  return {
    flights,
    blast:blasts.add,
    clear(){flights.clear();smoke.clear();blasts.clear();events.length=0;recent=null;particles.visible=false;previousMap=undefined;glow.spellPower=0;},
    gesture(time){
      for(let i=events.length-1;i>=0;i--)
        if(events[i].color)return spellGesture(time-events[i].start);
      return null;
    },
    cast(id,start) {
      recent={id,start};
      enqueue({start,color:affinity(id),duration:1.3});
    },
    // Rudyom's wand runs usecode, so it never emits a spellbook cast.
    // Start the hand gesture on a valid target and leave the blast to Exult.
    transmute(start){
      enqueue({start,color:violet,duration:1.3});
    },
    bless(x,y,z,start){
      enqueue({id:7,x,y:z*.5,z:y,start,duration:2.2});
    },
    soulCage(well,start){
      enqueue({well,start,x:well?167:167.5,z:well?1363:1383.5,duration:1.76});
    },
    freeSouls(start){enqueue({release:true,start,duration:4.22});},
    spark(id,x,y,z,start) {
      // Only these sprite indices have a defined meaning here. Other
      // script effects (and the original sprites in classic) are untouched.
      if(id===3)smoke.add(x,z*.5,y,start);
      else if(id===12||id===16||id===13)
        enqueue({id,x,y:z*.5,z:y,start,duration:id===12?2.07:2});
    },
    update(state,time,hero) {
      glow.spellPower=0;
      if(state.map!==previousMap) {
        previousMap=state.map;previousHp=state.hp;
        smoke.clear();blasts.clear();events.length=0;recent=null;particles.visible=false;
      }
      smoke.draw(time,renderer.domElement.height);
      if(recent&&state.targeting)recent.start=time;
      if(recent&&time-recent.start>3)recent=null;
      if(state.hp>previousHp&&recent&&[25,44,63].includes(recent.id)) {
        enqueue({start:time,color:mint,healing:true,duration:1.3});
        recent=null;
      }
      previousHp=state.hp;
      if(!events.length&&!flights.active&&!blasts.active)return;
      count=0;
      flights.draw(state,time,dot);
      let hands;
      for(let i=events.length-1;i>=0;i--) {
        const e=events[i],age=time-e.start;
        if(age>=e.duration){events.splice(i,1);continue;}
        if(age<0||state.wizardEye)continue;
        if(e.id===7)blessing(e,age);
        else if(e.release)releaseSpirits(e,age);
        else if(e.well!=null)bind(e,age);
        else if(e.id===12)fireworks(e,age);
        else if(e.color){
          hands??=hero?.palms();
          if(hands)conjure(e,age,hero,hands);
          else flourish(age,e.color,e.healing);
        }
        else marker(e,age);
      }
      blasts.draw(state,time,glow,dot);
      particles.visible=count>0;
      if(count){
        screen.value=renderer.domElement.height*.5;
        geometry.setDrawRange(0,count);
        xyz.needsUpdate=ink.needsUpdate=scale.needsUpdate=true;
      }
      if(glow.spellPower>0)return glow;
    }
  };
}
