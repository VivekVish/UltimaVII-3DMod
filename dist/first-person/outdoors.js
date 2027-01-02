import {addHighlands,horizon} from './highlands.js';
import {airscape} from './airscape.js';
import {distantFields} from './distant-fields.js';
import {distantTowns} from './distant-towns.js';
import {treeLine} from './trees.js';
import {isSilverleaf} from './trees-horizon.js';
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
const {lerp,smoothstep}=T.MathUtils;

// Keep a flame on its fixture when the nearest-light ranking changes.
// A survey can recreate the same point, so match on position too. A slot
// being reassigned dims in place before it lights the next fixture.
function chooseLamps(lamps,sources,step){
  const pending=sources.slice(0,lamps.length);
  for(const slot of lamps){
    if(!slot.point)continue;
    const point=slot.point;
    let i=pending.indexOf(point);
    // Most moving effects mutate a persistent vector. Scripted shots can
    // also create a fresh point every frame. Follow the nearest matching
    // glow without taking a different moving lamp's own vector.
    if(i<0){
      let best=Infinity;
      for(let j=0;j<pending.length;j++){
        const p=pending[j];
        if(!p||lamps.some(s=>s.point===p))continue;
        const d=p.distanceToSquared(point);
        if(d>=best)continue;
        const spell=point.spellPower!=null&&p.spellPower!=null&&p.spellTint.equals(point.spellTint);
        const wisp=point.wispPower!=null&&p.wispPower!=null;
        if(d>(spell?2.25:wisp?.36:0))continue;
        best=d;i=j;
      }
    }
    if(i>=0){
      slot.point=pending[i];
      pending[i]=null;
      slot.gain=Math.min(1,slot.gain+step);
    }else{
      slot.gain=Math.max(0,slot.gain-step);
      if(!slot.gain)slot.point=null;
    }
  }
  for(const p of pending){
    if(!p)continue;
    const slot=lamps.find(s=>!s.point);
    if(!slot)break;
    slot.point=p;
    slot.gain=step;
  }
}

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

export function atmosphere(scene,compact,readTerrain,towns,mountains=towns?.mountains,waterAt) {
  const sky=dome(skyHDR),background=compact?new T.Group():new T.Scene();
  background.add(sky);
  const updateHorizon=horizon(sky.material.uniforms,readTerrain);
  // Only the aerial scenery's opacity responds to weather. Keep the
  // actual flying height for the mountains, camera and landing blend.
  const aerialFade={value:0},townVisibility={value:0};
  const updateAirscape=airscape(background,{...sky.material.uniforms,flight:aerialFade},readTerrain);
  const updateFields=distantFields(background,sky.material.uniforms,readTerrain);
  const updateTowns=distantTowns(background,{...sky.material.uniforms,landVisibility:townVisibility},towns);
  background.userData.flight=new T.Vector3();
  const updateTreeLine=treeLine(background,sky.material.uniforms,readTerrain);
  const updateHighlands=addHighlands(background,sky.material.uniforms,mountains,waterAt);
  const sun=new T.DirectionalLight(0xffd697,2.5), fill=new T.HemisphereLight(0xe7efff,0xe1ae82,1.65);
  sun.name='Sun';
  sun.castShadow=true;
  const size=compact?512:4096;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:1,far:93});
  sun.shadow.normalBias=.014;sun.shadow.bias=-.000085;
  const lantern=new T.PointLight(0xffc07a,2,8);
  const overheadLamp=new T.Vector3();
  const glow=new T.Color(0xb5e5ff),flame=new T.Color(0xffae5a);
  const daylightMist=new T.Color(0xb4c8d9),outward=new T.Vector3(),toOpening=new T.Vector3();
  let magical=0,torch=0,lastTime=null,lastMap,lastDungeon,lastRevision;
  const lastEye=new T.Vector3();
  scene.add(sun,sun.target,fill,lantern);
  if(compact)scene.add(background);
  else scene.userData.backdrop=background;
  scene.fog=new T.Fog(0xead5b8,10,36);
  const lamps=Array.from({length:compact?0:lampLimit},()=>{
    const light=new T.PointLight(0xffab55,0,5.5);
    scene.add(light);return {light,point:null,gain:0};
  });
  const params=sky.material.uniforms;
  const silver=new T.Color(0xb8d4ff);
  const shade=new T.Vector4();
  scene.userData.cloudLight={cloudBank:params.cloudTex,cloudBase:{value:shade}};
  const particles=precipitation(scene);
  const shafts=compact?null:interiorLight(scene);
  const crowns=[];
  function update(camera,state,t,sources,hull,deckView,windows,foot,lightOrigin=camera.position){
    if(!compact&&skyHDR.image?.width&&!scene.environment)scene.environment=skyHDR;
    const hours=state.hour+state.minute/60;
    params.lunarDay.value=(state.day||0)+hours/24;
    const phase=(hours-6)*Math.PI/12;
    const day=state.dungeon?0:T.MathUtils.smoothstep(Math.sin(phase)+.28,-.07,.38);
    const high=Math.max(0,Math.sin(phase));
    const skyState=state.sky??weatherSnapshot(state);
    const {clouds,flash,azimuth,rain,wetness}=skyState;
    const {inside,fog,clear}=skyState.inside==null?weatherSnapshot(state):skyState;
    // Blend the streamed world and all of its stand-ins together. Taking
    // either side away early exposes the bare sky behind the last street.
    const visibility=(1-rain)*(1-fog);
    const open=state.dungeon||state.ship||state.wizardEye?0:(1-inside)*visibility;
    params.landVisibility.value=open;
    updateHorizon(state,inside,fog);
    updateTreeLine(state);
    surfaceWeather.value.set(wetness,rain,t);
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
      .355*clouds-.052,day*(1-clouds)*(1-fog));
    shafts?.(camera,state,sources,sunVector,high,clouds,t,windows,1-day,inside,clear);
    background.position.copy(camera.position);
    background.visible=!state.dungeon;
    updateHighlands(state,camera.position);
    scene.fog.color.copy(params.haze.value);
    if(state.dungeon)scene.fog.color.set(0x16232c);
    scene.background=scene.fog.color;
    scene.fog.near=state.dungeon?4:lerp(17-7*inside,2,fog);
    // Keep some material contrast right to the streaming edge. The display
    // pass can then dissolve distant geometry into the actual skyline.
    const extended=open>0&&!!towns&&!state.map&&!state.vision;
    // The current ground can trail the player by a full eight-tile
    // survey step. Finish the handoff before that edge can enter view.
    background.userData.edge=open?state.radius-(extended?9:0):0;
    background.userData.visibility=open;
    const horizonFar=state.radius+(extended?63:compact?9:15);
    const landFar=lerp(lerp(state.radius-4,32,rain),horizonFar,open);
    scene.fog.far=state.dungeon?28:lerp(landFar,20,fog);
    if(camera.isOrthographicCamera){
      // The entire map is already one camera boom away. Keep nearby
      // rooms readable, including in caves and during heavy weather.
      const distance=camera.position.distanceTo(lightOrigin);
      scene.fog.near+=distance;
      scene.fog.far+=distance;
    }
    if(hull&&!deckView) {
      // Measure visibility from the deck. Otherwise a camera farther
      // back than the fog limit loses the whole ship in a squall.
      const eye=camera.position;
      const distance=Math.hypot(eye.x-hull.x,eye.y-hull.y-1.5,eye.z-hull.z);
      scene.fog.near=distance+lerp(1-4*rain,-5,fog);
      scene.fog.far=distance+lerp(29-10*rain,14,fog);
    }
    const flying=state.ship?.carpet&&hull;
    const flight=flying?T.MathUtils.smoothstep(hull.y,0,18):0;
    params.flight.value=flight;
    aerialFade.value=flight*visibility;
    townVisibility.value=flight>0?visibility:open;
    updateAirscape(state,aerialFade.value>0);
    updateFields(state,extended);
    updateTowns(state,extended||aerialFade.value>0,flight>0);
    if(extended)background.userData.flight.set(camera.position.x-(foot?.x??state.x),
      camera.position.z-(foot?.z??state.y),0);
    else background.userData.flight.set(0,0,0);
    if(flying) {
      // The loaded area is centred on the Avatar, several tiles forward
      // of a chase camera. Reserve room for a partial ground refresh.
      const eye=camera.position;
      background.userData.flight.set(eye.x-state.x,eye.z-state.y,flight);
      background.userData.edge=state.radius-8;
      background.userData.visibility=lerp(visibility,1,flight);
      // Rain should obscure the horizon while leaving enough visibility
      // beneath the rug to line up a landing. The camera may be another
      // thirty tiles above the carpet when tilted down or zoomed in.
      const below=Math.hypot(eye.x-hull.x,eye.y,eye.z-hull.z);
      const {near,far}=scene.fog;
      // A descending carpet still uses the chase camera. Leave contrast
      // where the actual masonry blends into the skyline at deck height.
      const offset=Math.hypot(eye.x-state.x,eye.z-state.y);
      const floor=background.userData.edge+offset+(compact?9:18);
      const clearFar=Math.max(floor,lerp(far,compact?62:94,flight));
      scene.fog.near=lerp(lerp(near+14*flight,lerp(near,below-8,flight),rain),lerp(near,below-13,flight),fog);
      scene.fog.far=lerp(lerp(clearFar,lerp(far,below+24,flight),rain),lerp(far,below+12,flight),fog);
    }
    if(inside&&!state.dungeon){
      scene.fog.color.multiplyScalar(1-.58*inside);
      // Ordinary rooms are too short for a bank of outdoor haze. Reserve
      // it for the distant end of a long hall or the view through a door.
      if(!state.ship&&!state.wizardEye&&!state.vision){
        const hall=inside*clear*smoothstep(high,.02,.38);
        scene.fog.near+=14*hall;
        scene.fog.far+=17*hall;
      }
    }
    if(state.vision&&orreryVision(state)){
      // The overhead camera is already a whole room above the instrument.
      const eye=camera.position,distance=Math.hypot(eye.x-state.x,eye.y,eye.z-state.y);
      scene.fog.near=distance+2;
      scene.fog.far=distance+21;
    }
    const cut=lastTime===null||lastMap!==state.map||lastDungeon!==state.dungeon||lastRevision!==state.revision||
      t<lastTime||camera.position.distanceToSquared(lastEye)>64;
    lastMap=state.map;lastDungeon=state.dungeon;lastRevision=state.revision;
    lastEye.copy(camera.position);
    // Let the blue light spill onto the ground after dusk. Fixtures,
    // spells and wisps always have first use of the existing light slots.
    if(day<1&&crowns.length&&sources.length<lamps.length){
      const distance=p=>p.distanceToSquared(lightOrigin);
      sources=sources.concat(crowns.filter(p=>distance(p)<180).sort((a,b)=>distance(a)-distance(b)));
    }
    chooseLamps(lamps,sources,cut?1:Math.min(1,(t-lastTime)/.14));
    let windowFill=0
    for(const {light,point:p,gain} of lamps){
      if(p)light.position.copy(p);
      if(p?.entrance){
        // At the threshold the exit should read as outdoors even while
        // the engine still considers the Avatar to be underground.
        const distance=toOpening.subVectors(p,lightOrigin).length();
        const view=camera.getWorldDirection(outward).dot(toOpening.normalize());
        const spill=(1-T.MathUtils.smoothstep(distance,4,12))*T.MathUtils.smoothstep(view,.26,.86)*
          Math.max(0,Math.sin(phase))*(1-.52*clouds);
        scene.fog.color.lerp(daylightMist,.72*spill*gain);
        light.color.set(0xbfdcff).lerp(new T.Color(0xffedca),high*.59)
        light.distance=13
        light.intensity=1.8+Math.max(0,Math.sin(phase))*25*(1-.48*clouds)
      }else if(p?.firePower!=null){
        light.color.set(0xff913e);
        light.distance=6.8;
        light.intensity=p.firePower;
      }else if(p?.spellPower!=null){
        // Borrow an unused light so spellcasting never displaces a lamp.
        light.color.copy(p.spellTint)
        light.distance=3.6
        light.intensity=1.35*p.spellPower
      }else if(p?.wispPower!=null){
        light.color.set(0x419fff)
        light.distance=5
        light.intensity=p.wispPower
      }else if(p?.silverleaf){
        light.color.set(0x539fff)
        light.distance=6.5
        light.intensity=16*(1.-day)
      }else if(p?.windowNormal){
        const exposure=Math.max(0,-sunVector.dot(p.windowNormal))*(1-clouds)
        light.color.set(0xc4ddff).lerp(new T.Color(0xffce85),.2+.8*exposure)
        light.distance=7.5
        light.intensity=.12+day*(5+6.8*exposure)*(1-.42*clouds)+flash*2.5
        windowFill=Math.max(windowFill,day*gain*(1-smoothstep(p.distanceTo(lightOrigin),2,7)))
      }else{
        light.color.set(0xffab55)
        light.distance=5.5
        const phase=p?p.x*1.71+p.y*2.33+p.z*.91:0;
        light.intensity=p?4.25+.37*Math.sin(t*7+phase)+.22*Math.sin(t*13-phase):0;
        if(p&&state.dungeon)light.intensity*=1-T.MathUtils.smoothstep(p.distanceToSquared(lightOrigin),20*20,28*28);
      }
      light.intensity*=gain;
    }
    const x=hull?.x??state.x,y=hull?.z??state.y,z=flying?hull.y+.5:state.z*.5;
    alignSun(sun,sunVector,x,z,y);
    // Keep the same shader variant across entrances. No sun reaches the
    // underground scene, so the shadow map can wait until we leave it.
    sun.shadow.autoUpdate=!state.dungeon;
    sun.intensity=state.dungeon?0:(day*(3.65+high*.4)+(1.-day)*.73)*(1.-clouds);
    sun.color.set(0xffc27a).lerp(new T.Color(0xfff2d7),high).lerp(new T.Color(0x8eb8ff),1.-day);
    const sunlight=day*(1-clouds);
    fill.intensity=lerp((.22+day*.77+.24*(1.-day))*(1-.21*sunlight),.22+day*.32,inside);
    scene.environmentIntensity=day*lerp(.175*(1-.25*sunlight),.06,inside);
    fill.color.set(0x799bd7).lerp(new T.Color(0xb8d7ff),day);
    // In overhead view the eye is inside the visible Avatar. Keep it as
    // the reference for fog and windows, but light the party from above
    // and to one side, even while entering a room or lighting a torch.
    const overhead=camera.isOrthographicCamera;
    const lampOrigin=overhead?overheadLamp.set(.75,2.12,.55).add(lightOrigin):lightOrigin;
    lantern.position.copy(lampOrigin);
    lantern.intensity=lerp(1-day,3.2-1.7*windowFill,inside);
    // Let the four original candles shape the stable. In the rear room,
    // rake light across the planks from the side of the remaining window.
    // Ease the player's light back in when leaving either space.
    if(state.map===0&&!state.dungeon&&x>1055&&x<1085&&y>2179&&y<2209) {
      const room=1-T.MathUtils.smoothstep(Math.hypot(lightOrigin.x-1065,lightOrigin.z-2181.8),3.7,6.9);
      const stall=1-T.MathUtils.smoothstep(Math.hypot(lightOrigin.x-1069.5,lightOrigin.z-2197),5,9);
      const shelter=Math.max(room,stall);
      fill.intensity*=1-.62*shelter;
      scene.environmentIntensity*=1-.35*shelter;
      lantern.position.lerp(new T.Vector3(1062.95,2.16,2182.42),room);
      lantern.position.lerp(new T.Vector3(1071.65,1.87,2196.62),stall);
      lantern.color.set(0xffc07a).lerp(new T.Color(0xffdbb0),room).lerp(new T.Color(0xb2cef6),stall);
      lantern.intensity+=room*(8.7-lantern.intensity)+stall*(4.1-lantern.intensity);
      if(stall)for(const {light} of lamps)light.intensity*=1+.65*stall;
    } else if(state.dungeon){
      // Keep the fill just behind the shoulder. A lamp in front of the
      // camera lands almost inside a follower at a narrow threshold,
      // washing them out and casting an implausible light from below.
      fill.intensity=.98;
      fill.color.set(0x86b9dc);
      fill.groundColor.set(0x837582);
      if(!overhead)lantern.position.set(.62,.08,.52).applyQuaternion(camera.quaternion).add(lightOrigin);
      lantern.intensity=9.6;
      lantern.color.set(0xffd39b);
    } else lantern.color.set(0xffc07a);
    if(!state.dungeon)fill.groundColor.set(0xe1ae82);
    // Lightning lights the cloud bank and scatters into the room through
    // actual windows. Use the existing shadow map and avoid a white overlay.
    if(flash){
      const brightness=flash*(.48+.52*day);
      fill.color.lerp(silver,.51*flash);
      fill.intensity+=brightness*lerp(.6,.105,inside);
      scene.environmentIntensity+=brightness*lerp(.072,.02,inside);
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
      lantern.position.lerp(lampOrigin,cold+warm);
      if(!overhead)lantern.position.y+=1.14*cold+.42*warm;
      const daylight=lerp(sunlight,windowFill*.48,inside);
      const strength=1-.78*daylight;
      lantern.intensity+=strength*(cold*(7+.18*Math.sin(t*2.4))+warm*(4+.34*Math.sin(t*9)+.25*Math.sin(t*19)));
    }
  }
  update.lantern=lantern;
  update.backdrop=background;
  update.deck=particles.deck;
  update.survey=(state,structures)=>{
    crowns.length=0;
    if(!compact)for(const o of state.objects??[]){
      if(o.z||o.actor||!isSilverleaf(o.shape,o.frame))continue;
      const point=new T.Vector3(o.x-(o.w-1)/2,o.shape===826?8:3,o.y-(o.d-1)/2);
      point.silverleaf=true;
      crowns.push(point);
    }
    particles.survey(state,structures);
    shafts?.survey(state,structures);
  };
  return update;
}
