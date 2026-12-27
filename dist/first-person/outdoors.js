import {addHighlands,horizon} from './highlands.js';
import {airscape} from './airscape.js';
import {distantFields} from './distant-fields.js';
import {distantTowns} from './distant-towns.js';
import {treeLine} from './trees.js';
import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {dome} from './clouds.js';
import {precipitation} from './weather.js';
import {surfaceWeather} from './rain-finish.js';
import {weatherSnapshot} from './weather-cycle.js';
import {interiorLight} from './interior-light.js';
import {orreryVision} from './vision.js';
import {lifeTree} from './castambre.js';

const lampLimit=5;

// Keep the nearby slots (including a spell in flight) first. A distant
// torch in a long hall can use an idle lamp up to the fog horizon.
export function hallLights(nearby,fixtures,eye){
  if(nearby.length>=lampLimit)return;
  const far=[];
  for(const p of fixtures){
    if(p.wispPower!=null||p.entrance||p.firePower||p.spellPower||p.windowNormal)continue;
    const d=p.distanceToSquared(eye);
    if(d>=180&&d<28*28)far.push(p);
  }
  far.sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye));
  for(const p of far){
    nearby.push(p);
    if(nearby.length===lampLimit)break;
  }
}

export const vegetation=o=>o.shape===306||!lifeTree(o)&&/tree|stump|weeds|shrubbery|small bush|brambles|reeds|cattails|fern|cactus|^plant$/i.test(o.name);
const skyHDR=new HDRLoader().load(new URL('./wilds/sky.hdr',import.meta.url).href,tex=>{
  tex.mapping=T.EquirectangularReflectionMapping;
  tex.wrapS=T.RepeatWrapping;
});
// Keep a stationary wall on the same texels when the Avatar crosses a tile.
// The two axes must match the directional light's orthographic camera.
function alignSun(sun,direction,x,y,z) {
  const p=sun.target.position.set(x,y,z);
  const across=sun.position.crossVectors(sun.shadow.camera.up,direction).normalize();
  const step=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
  for(let i=0;i<2;i++){
    const offset=p.dot(across);
    p.addScaledVector(across,Math.round(offset/step)*step-offset);
    if(i===0)across.crossVectors(direction,across);
  }
  sun.position.copy(p).addScaledVector(direction,45);
}

export function atmosphere(scene,compact,readTerrain,towns) {
  const sky=dome(skyHDR),background=compact?new T.Group():new T.Scene();
  background.add(sky);
  const updateHorizon=horizon(sky.material.uniforms,readTerrain);
  const updateAirscape=airscape(background,sky.material.uniforms,readTerrain);
  const updateFields=distantFields(background,sky.material.uniforms,readTerrain);
  const updateTowns=distantTowns(background,sky.material.uniforms,towns);
  background.userData.flight=new T.Vector3();
  const updateTreeLine=treeLine(background,sky.material.uniforms,readTerrain);
  addHighlands(background,sky.material.uniforms).catch(console.error);
  const sun=new T.DirectionalLight(0xffd697,2.5), fill=new T.HemisphereLight(0xe7efff,0xe1ae82,1.65);
  sun.name='Sun';
  sun.castShadow=true;
  const size=compact?512:4096;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:1,far:93});
  sun.shadow.normalBias=.014;sun.shadow.bias=-.000085;
  const lantern=new T.PointLight(0xffc07a,2,8);
  const glow=new T.Color(0xb5e5ff),flame=new T.Color(0xffae5a);
  const daylightMist=new T.Color(0xb4c8d9),outward=new T.Vector3(),toOpening=new T.Vector3();
  let magical=0,torch=0,lastTime=0;
  scene.add(sun,sun.target,fill,lantern);
  if(compact)scene.add(background);
  else scene.userData.backdrop=background;
  scene.fog=new T.Fog(0xead5b8,10,36);
  const lamps=Array.from({length:compact?0:lampLimit},()=>{
    const light=new T.PointLight(0xffab55,0,5.5);
    scene.add(light);return light;
  });
  const params=sky.material.uniforms;
  const silver=new T.Color(0xb8d4ff);
  const shade=new T.Vector4();
  scene.userData.cloudLight={cloudBank:params.cloudTex,cloudBase:{value:shade}};
  const particles=precipitation(scene);
  const shafts=compact?null:interiorLight(scene);
  function update(camera,state,t,sources,hull,deckView,windows){
    if(!compact&&skyHDR.image?.width&&!scene.environment)scene.environment=skyHDR;
    const hours=state.hour+state.minute/60;
    params.lunarDay.value=(state.day||0)+hours/24;
    updateHorizon(state);
    updateTreeLine(state);
    const phase=(hours-6)*Math.PI/12;
    const day=state.dungeon?0:T.MathUtils.smoothstep(Math.sin(phase)+.28,-.07,.38);
    const high=Math.max(0,Math.sin(phase));
    const {clouds,flash,azimuth,rain,wetness}=state.sky??weatherSnapshot(state);
    surfaceWeather.value.set(wetness,rain,t);
    const storm=rain>.05;
    const foggy=!state.dungeon&&(state.fog||state.weather===4);
    params.overcast.value=clouds;
    params.flash.value=flash;
    params.flashDir.value.set(Math.cos(azimuth),.52,Math.sin(azimuth)).normalize();
    particles(state,t,Math.min(1,day+.28*flash));
    params.day.value=day;
    params.time.value=t;
    params.haze.value.set(0xbeb0a0).lerp(new T.Color(0xb2cddd),high).lerp(new T.Color(0x20304b),1.-day);
    if(!state.ship&&!state.dungeon)
      params.haze.value.lerp(new T.Color(0xe2bc92),params.arid.value*day*.64);
    if(clouds)params.haze.value.lerp(new T.Color(0x718497).multiplyScalar(.025+.975*day),clouds);
    if(flash)params.haze.value.lerp(silver,.14*flash);
    params.sky.value.set(0x5186ae).lerp(new T.Color(0x3e81ba),high).multiplyScalar(.035+.965*day);
    const sunVector=params.sun.value.set(Math.cos(phase),.42+high*.7,.77).normalize();
    // Project the cloud bank above the scene along the direction of
    // sunlight. The sky looks through the same field from the camera.
    const slope=.141/Math.sqrt(sunVector.y*sunVector.y+.027);
    params.cloudOffset.value.set((camera.position.x-1079)*.001,(camera.position.z-2214)*.001);
    shade.set(slope*sunVector.x-t*.00086,slope*sunVector.z-t*.00033,
      .355*clouds-.052,day*(1-clouds)*(foggy?0:1));
    shafts?.(camera,state,sources,sunVector,high,clouds,t,windows,1-day);
    background.position.copy(camera.position);
    background.visible=!state.dungeon;
    scene.fog.color.copy(params.haze.value);
    if(state.dungeon)scene.fog.color.set(0x16232c);
    scene.background=scene.fog.color;
    scene.fog.near=state.dungeon?4:state.inside?10:17;
    scene.fog.far=state.dungeon?28:T.MathUtils.lerp(state.radius-4,32,rain);
    // Keep some material contrast right to the streaming edge. The display
    // pass can then dissolve distant geometry into the actual skyline.
    const open=!state.dungeon&&!state.inside&&!state.ship&&!state.wizardEye&&!foggy&&!storm;
    const extended=open&&!!towns&&!state.map&&!state.vision;
    background.userData.edge=open?state.radius:0;
    if(open)scene.fog.far=state.radius+(extended?63:compact?9:15);
    if(foggy) {scene.fog.near=2;scene.fog.far=20;}
    if(hull&&!deckView) {
      // Measure visibility from the deck. Otherwise a camera farther
      // back than the fog limit loses the whole ship in a squall.
      const eye=camera.position;
      const distance=Math.hypot(eye.x-hull.x,eye.y-hull.y-1.5,eye.z-hull.z);
      scene.fog.near=distance+(foggy?-5:storm?-3:1);
      scene.fog.far=distance+(foggy?14:storm?19:29);
    }
    const flying=state.ship?.carpet&&hull;
    const flight=flying?T.MathUtils.smoothstep(hull.y,0,18):0;
    params.flight.value=flight;
    updateAirscape(state,flight>0&&!foggy&&!storm);
    updateFields(state,extended);
    updateTowns(state,extended||flight>0&&!foggy&&!storm,flight>0);
    background.userData.flight.set(0,0,0);
    if(flying&&(flight>0||!foggy&&!storm)) {
      // The loaded area is centred on the Avatar, several tiles forward
      // of a chase camera. Reserve room for a partial ground refresh.
      const eye=camera.position;
      background.userData.flight.set(eye.x-state.x,eye.z-state.y,flight);
      background.userData.edge=state.radius-8;
      // Rain should obscure the horizon while leaving enough visibility
      // beneath the rug to line up a landing. The camera may be another
      // thirty tiles above the carpet when tilted down or zoomed in.
      if(foggy||storm){
        const below=Math.hypot(eye.x-hull.x,eye.y,eye.z-hull.z);
        scene.fog.near+=flight*(below-(foggy?13:8)-scene.fog.near);
        scene.fog.far+=flight*(below+(foggy?12:24)-scene.fog.far);
      }else{
        scene.fog.near+=14*flight;
        // A descending carpet still uses the chase camera. Do not
        // collapse its visibility to a ship's short water horizon.
        // Leave contrast behind the threshold where optics.js blends
        // the actual masonry into the skyline, even at deck height.
        const offset=Math.hypot(eye.x-state.x,eye.z-state.y);
        const floor=background.userData.edge+offset+(compact?9:18);
        scene.fog.far=Math.max(floor,scene.fog.far+flight*((compact?62:94)-scene.fog.far));
      }
    }
    if(state.inside&&!state.dungeon){
      scene.fog.color.multiplyScalar(.42);
      // Ordinary rooms are too short for a bank of outdoor haze. Reserve
      // it for the distant end of a long hall or the view through a door.
      if(!foggy&&!state.weather&&!state.overcast&&!state.ship&&!state.wizardEye&&!state.vision){
        const clear=T.MathUtils.smoothstep(high,.02,.38);
        scene.fog.near+=14*clear;
        scene.fog.far+=17*clear;
      }
    }
    if(state.vision&&orreryVision(state)){
      // The overhead camera is already a whole room above the instrument.
      const eye=camera.position,distance=Math.hypot(eye.x-state.x,eye.y,eye.z-state.y);
      scene.fog.near=distance+2;
      scene.fog.far=distance+21;
    }
    scene.environmentIntensity=(state.inside?.06:.175)*day;
    let windowFill=0
    for(let i=0;i<lamps.length;i++){
      const light=lamps[i],p=sources[i];
      if(p)light.position.copy(p);
      if(p?.entrance){
        // At the threshold the exit should read as outdoors even while
        // the engine still considers the Avatar to be underground.
        const distance=toOpening.subVectors(p,camera.position).length();
        const view=camera.getWorldDirection(outward).dot(toOpening.normalize());
        const spill=(1-T.MathUtils.smoothstep(distance,4,12))*T.MathUtils.smoothstep(view,.26,.86)*
          Math.max(0,Math.sin(phase))*(1-.52*clouds);
        scene.fog.color.lerp(daylightMist,.72*spill);
        light.color.set(0xbfdcff).lerp(new T.Color(0xffedca),high*.59)
        light.distance=13
        light.intensity=1.8+Math.max(0,Math.sin(phase))*25*(1-.48*clouds)
      }else if(p?.firePower){
        light.color.set(0xff913e);
        light.distance=6.8;
        light.intensity=p.firePower;
      }else if(p?.spellPower){
        // Borrow an unused light so spellcasting never displaces a lamp.
        light.color.copy(p.spellTint)
        light.distance=3.6
        light.intensity=1.35*p.spellPower
      }else if(p?.wispPower!=null){
        light.color.set(0x419fff)
        light.distance=5
        light.intensity=p.wispPower
      }else if(p?.windowNormal){
        const exposure=Math.max(0,-sunVector.dot(p.windowNormal))*(1-clouds)
        light.color.set(0xc4ddff).lerp(new T.Color(0xffce85),.2+.8*exposure)
        light.distance=7.5
        light.intensity=.12+day*(5+6.8*exposure)*(1-.42*clouds)+flash*2.5
        windowFill=Math.max(windowFill,day*(1-T.MathUtils.smoothstep(p.distanceTo(camera.position),2,7)))
      }else{
        light.color.set(0xffab55)
        light.distance=5.5
        light.intensity=p?4.25+.37*Math.sin(t*7+i)+.22*Math.sin(t*13-i):0;
        if(p&&state.dungeon)light.intensity*=1-T.MathUtils.smoothstep(p.distanceToSquared(camera.position),20*20,28*28);
      }
    }
    const x=hull?.x??state.x,y=hull?.z??state.y,z=flying?hull.y+.5:state.z*.5;
    alignSun(sun,sunVector,x,z,y);
    // Keep the same shader variant across entrances. No sun reaches the
    // underground scene, so the shadow map can wait until we leave it.
    sun.shadow.autoUpdate=!state.dungeon;
    sun.intensity=state.dungeon?0:(day*(3.65+high*.4)+(1.-day)*.73)*(1.-clouds);
    sun.color.set(0xffc27a).lerp(new T.Color(0xfff2d7),high).lerp(new T.Color(0x8eb8ff),1.-day);
    fill.intensity=.22+day*(state.inside?.32:.77)+(!state.dungeon&&!state.inside?.24*(1.-day):0);
    if(!state.inside&&!state.dungeon){
      const clear=day*(1-clouds);
      fill.intensity*=1-.21*clear;
      scene.environmentIntensity*=1-.25*clear;
    }
    fill.color.set(0x799bd7).lerp(new T.Color(0xb8d7ff),day);
    lantern.position.copy(camera.position);
    lantern.intensity=state.inside||state.dungeon?3.2-1.7*windowFill:1-day;
    // Let the four original candles shape the stable. In the rear room,
    // rake light across the planks from the side of the remaining window.
    // Ease the player's light back in when leaving either space.
    if(state.map===0&&!state.dungeon&&x>1055&&x<1085&&y>2179&&y<2209) {
      const room=1-T.MathUtils.smoothstep(Math.hypot(camera.position.x-1065,camera.position.z-2181.8),3.7,6.9);
      const stall=1-T.MathUtils.smoothstep(Math.hypot(camera.position.x-1069.5,camera.position.z-2197),5,9);
      const shelter=Math.max(room,stall);
      fill.intensity*=1-.62*shelter;
      scene.environmentIntensity*=1-.35*shelter;
      lantern.position.lerp(new T.Vector3(1062.95,2.16,2182.42),room);
      lantern.position.lerp(new T.Vector3(1071.65,1.87,2196.62),stall);
      lantern.color.set(0xffc07a).lerp(new T.Color(0xffdbb0),room).lerp(new T.Color(0xb2cef6),stall);
      lantern.intensity+=room*(8.7-lantern.intensity)+stall*(4.1-lantern.intensity);
      if(stall)for(const lamp of lamps)lamp.intensity*=1+.65*stall;
    } else if(state.dungeon){
      // Keep the fill just behind the shoulder. A lamp in front of the
      // camera lands almost inside a follower at a narrow threshold,
      // washing them out and casting an implausible light from below.
      fill.intensity=.98;
      fill.color.set(0x86b9dc);
      fill.groundColor.set(0x837582);
      lantern.position.set(.62,.08,.52).applyQuaternion(camera.quaternion).add(camera.position);
      lantern.intensity=9.6;
      lantern.color.set(0xffd39b);
    } else lantern.color.set(0xffc07a);
    if(!state.dungeon)fill.groundColor.set(0xe1ae82);
    // Lightning lights the cloud bank and scatters into the room through
    // actual windows. Use the existing shadow map and avoid a white overlay.
    if(flash){
      const brightness=flash*(.48+.52*day);
      fill.color.lerp(silver,.51*flash);
      fill.intensity+=brightness*(state.inside?.105:.6);
      scene.environmentIntensity+=brightness*(state.inside?.02:.072);
      sun.color.lerp(silver,.88*flash);
      sun.intensity+=brightness*(.26+.74*rain);
    }
    // Use the engine's actual duration and equipment. Share the player
    // lamp so dimming a spell does not require recompiling any shaders.
    const fade=1-Math.exp(-7*Math.max(0,t-lastTime));
    lastTime=t;
    magical+=(Number(!!state.magicLight)-magical)*fade;
    torch+=(Number(!!state.torch)-torch)*fade;
    const visible=state.wizardEye||hull&&!deckView?0:1;
    const cold=magical*visible,warm=torch*visible*(1-cold);
    lantern.distance=(state.dungeon?13:8)+6*cold+2*warm;
    if(cold+warm>.001) {
      lantern.color.lerp(flame,warm).lerp(glow,cold);
      lantern.position.lerp(camera.position,cold+warm);
      lantern.position.y+=1.14*cold+.42*warm;
      const daylight=state.inside?windowFill*.48:day*(1-clouds);
      const strength=1-.78*daylight;
      lantern.intensity+=strength*(cold*(7+.18*Math.sin(t*2.4))+warm*(4+.34*Math.sin(t*9)+.25*Math.sin(t*19)));
    }
  }
  update.lantern=lantern;
  update.deck=particles.deck;
  update.survey=(state,structures)=>{
    particles.survey(state,structures);
    shafts?.survey(state,structures);
  };
  return update;
}
