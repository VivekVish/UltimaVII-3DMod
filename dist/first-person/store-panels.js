import * as T from 'three';
import {batchGeometry,construction} from './arch-geometry.js';
import {ironShutter} from './arch-gates.js';
import {materials} from './arch-materials.js';
import {fadeMaterial} from './scenery-fade.js';

// These three 081f/0820 panels change shape about their south-east
// tile. Other walls outside this building can also be 828 and 845.
export function mechanism(o){
  if(o.z!==0||o.actor)return;
  if((o.shape===876||o.shape===935)&&o.x===2199&&o.y===1953)return 'shutter';
  if(o.shape!==828&&o.shape!==845)return;
  if(o.x===2208&&o.y===1971&&o.quality===6||
     o.x===2197&&o.y===1967&&o.quality===3||
     o.x===2192&&o.y===1972&&o.quality===4)return 'pivot';
}

// 0832 lowers the iron in five steps, then leaves an invisible sill.
// Use the sampled height even if several frames pass between surveys.
export function panelPosition(o){
  if(mechanism(o)==='shutter')return o.shape===935?0:Math.min(1,((o.frame&31)+1)/5);
  if(mechanism(o)==='pivot')return o.shape===845?1:0;
}

export function panelArt(type){
  const b=construction();
  if(type==='shutter'){
    b.origin(-1.5,0,0);
    ironShutter(b,4,2.5,4);
    return b.finish();
  }
  // The heel is round so the shaft can turn within its own tile.
  // Break joints at alternating courses to suggest substantial mass.
  const steel=0x51545c,brass=0xb48745;
  b.origin(0,0,0);
  b.cylinder('forged',steel,0,1.25,0,.838,2.5,.838);
  b.box('masonry',0x807772,-1.84,1.25,0,3.29,2.46,.69);
  for(let i=0;i<5;i++){
    const joints=i%2?[-3.49,-2.84,-1.8,-.76,-.26]:[-3.49,-2.41,-1.34,-.26];
    for(let j=1;j<joints.length;j++){
      const left=joints[j-1],right=joints[j];
      b.beam('masonry',[0xaca39a,0x958c86,0x9f9a97][(i+j)%3],
        (left+right)*.5,.25+.5*i,0,right-left-.016,.486,.778+.013*((i+j)%3));
    }
  }
  for(const end of [-1,1]){
    const y=1.25+end*1.073;
    b.cylinder('forged',0x373a40,0,y,0,.941,.248,.941);
    for(const s of [-1,1]){
      b.cylinder('brass',brass,0,y+s*.082,0,.946,.029,.946);
      b.beam('forged',steel,-1.795,y,.414*s,3.32,.156,.042);
      for(let i=0;i<7;i++)b.tower('brass',brass,-.362-.49*i,y,.448*s,.048,.042,.048,0,Math.PI/2);
      b.block('forged',steel,-3.38,y,.422*s,.161,.16,.059,Math.PI/4);
      b.tower('brass',brass,-3.38,y,.46*s,.073,.064,.073,0,Math.PI/2);
    }
  }
  return b.finish();
}

export function storeEntrance(mark,objects){
  if(mark?.name!=='Alagner’s storeroom'||mark.x!==2184||mark.y!==1986)return;
  const door=objects?.find(o=>o.door&&o.shape===270&&o.x===2185&&o.y===1983&&!o.z);
  if(door)return {...mark,y:1985,z:0,range:0,focus:{id:door.id,x:2184,y:1983,height:1.15}};
}

// The pads send the party between rooms of the same building. Only
// signal a local jump, never a reload, a scrying view or an Orb landing.
export function storeCrossing(from,to){
  const inside=s=>s?.map===0&&!s.dungeon&&!s.wizardEye&&!s.vision&&s.z===0&&
    s.x>2176&&s.x<2223&&s.y>1936&&s.y<1983;
  return inside(from)&&inside(to)&&from.revision===to.revision&&
    Math.max(Math.abs(from.x-to.x),Math.abs(from.y-to.y))>=12;
}

// Only offer a standing forward hop when the player has actually
// built a staircase below the loft. Ordinary jumps still use WASD.
export function loftHop(s,objects,yaw){
  if(s.map!==0||s.dungeon||s.combat||s.vision||s.wizardEye||s.ship||s.jump||
    s.x<2198||s.x>2201||s.z!==1949-s.y||![0,2,4].includes(s.z)||
    !(Math.cos(yaw)>.961))return;
  if(!objects?.some(o=>o.shape===333&&o.x===2202&&o.y===1948&&o.z===0)||
    !objects.some(o=>(o.shape===873||o.shape===292)&&o.x===s.x&&o.y===1945&&o.z===2&&o.h===2))return;
  if(s.z===0)return 'Jump onto table';
  if(s.z===2)return 'Jump onto chair';
  if(objects.some(o=>o.door&&o.z===6&&o.shape===376&&Math.abs(o.y-1944)<=3&&
     Math.abs(o.x-2200)<=3&&!o.locked)&&
     !objects.some(o=>o.solid&&o.z>=6&&o.z<10&&s.x<=o.x&&s.x>o.x-o.w&&o.y>=1943&&o.y-o.d<1944))
    return 'Jump into loft';
}

export function loftPlacement(item,top,destination){
  if((item.shape===873||item.shape===292)&&top?.shape===333&&top.x===2202&&top.y===1948&&
     destination?.result===1&&destination.z===2&&destination.y===1945&&
     destination.x>=2198&&destination.x<=2201)return 'Below loft door';
}

// Only observe changes at an existing pivot. Loading a save, entering
// town or moving between two distant pads must be silent and immediate.
export function storePanels(scene,onSwing,stock=materials){
  const live=new Map();
  function survey(objects,instant,player){
    const present=new Set();
    let changed=false;
    for(const o of objects){
      const type=mechanism(o);
      if(!type||player?.map||player?.dungeon||player?.vision)continue;
      const key=o.x+o.y*4096,target=panelPosition(o);
      let panel=live.get(key);
      present.add(key);
      if(!panel){
        changed=true;
        const model=new T.Group(),finishes=stock();
        model.name='Alagner · '+type;
        for(const batch of panelArt(type)){
          const part=new T.Mesh(batchGeometry(batch),fadeMaterial(finishes[batch.finish]));
          part.castShadow=part.receiveShadow=batch.finish!=='shadow';
          model.add(part);
        }
        scene.add(model);
        panel={model,type,target,position:target};
        live.set(key,panel);
      }
      if(panel.target!==target)changed=true;
      if(instant){
        panel.position=target;
        panel.signal=false;
      }else if(panel.target!==target){
        if(type==='pivot'||panel.target===0||panel.target===1)panel.signal=true;
      }
      panel.o=o;
      panel.target=target;
      pose(panel);
    }
    for(const [key,p] of live)if(!present.has(key)){
      changed=true;
      for(const part of p.model.children)part.geometry.dispose();
      scene.remove(p.model);
      live.delete(key);
    }
    return changed;
  }
  function pose({model,type,position,o}){
    model.position.set(o.x,0,o.y);
    if(type==='pivot'){
      model.rotation.y=(T.MathUtils.smoothstep(position,0,1)-1)*Math.PI*.5;
    }else{
      model.position.y=(position-1)*2.5;
      model.visible=position>0;
    }
  }
  function animate(dt,eye,yaw,instant){
    for(const p of live.values()){
      if(p.position===p.target){p.signal=false;continue;}
      const {o,position,target}=p;
      const dx=o.x-eye.x,dz=o.y-eye.z,distance=Math.hypot(dx,dz);
      if(p.signal){
        // The hinge is diagonal to the lever. Describe the opening by
        // the centre of the moving leaf, not the corner of the wall.
        const x=dx-(p.type==='shutter'||target===1?1.5:0);
        const z=dz-(p.type==='pivot'&&target===0?1.5:0);
        const range=Math.hypot(x,z);
        if(distance<10||p.type==='shutter'&&distance<24)onSwing({
          id:o.id,opening:target<position,material:'iron',duration:.7,distance:range,
          pan:(Math.cos(yaw)*x+Math.sin(yaw)*z)/Math.max(range,.1),
          mechanism:p.type,dx:x,dz:z,rising:target>position
        });
        p.signal=false;
      }
      const change=dt/(p.type==='pivot'?.71:.59);
      p.position=instant?target:position+T.MathUtils.clamp(target-position,-change,change);
      pose(p);
      // Never sweep solid masonry through the player's eye if they
      // entered the passage as soon as the engine opened it.
      if(p.type==='pivot'&&distance<4){
        const a=p.model.rotation.y;
        if(Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<.64&&dx*Math.cos(a)-dz*Math.sin(a)>0){
          p.position=target;
          pose(p);
        }
      }
    }
  }
  return {survey,animate,clear:()=>survey([])};
}
