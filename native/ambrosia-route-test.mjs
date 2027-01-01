import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installedCaves,surveyAt} from './cave-world.mjs';
import {createCaveMap,caveTerrain} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';
import {quests,guideToContact} from '../dist/first-person/journal-quests.js';

// Have the journal choose the goal from the actual dialogue and party
// count. Meeting the Hydra alone must never switch to the return route.
function lead(at,ore=0,met=false,pit=true){
  const flags=new Set([0x08,0x106]);
  if(met)flags.add(0x2c7);
  const lines=[{face:159,text:'called Ambrosia'}];
  if(pit)lines.push({face:151,text:'pit where the hydra sits'});
  const pack={members:[{},{}],has:()=>false,count:s=>s===728?ore:0};
  const quest=quests(flags,false,[{lines}],pack).find(q=>q.id==='generators');
  guideToContact(quest,()=>-1,at,quest.id);
  return quest.steps.find(s=>!s.done);
}
const garden={map:0,z:0,x:2807,y:203,dungeon:false};
test('Ambrosia guides the landing, garden, crater and return according to party needs',()=>{
  const fairy={npc:151,actor:true,x:2808,y:203};
  const shore={...garden,x:2840,y:236};
  assert.equal(lead({...shore,ship:true}).point.name,'Ambrosia');
  assert.equal(lead({...garden,actors:[fairy]},0,false,false).contact[0],151);
  for(const here of [garden,shore,{...garden,y:196}]){
    for(const met of [false,true]){
      const point=lead(here,0,met,!met).point;
      assert.equal(point.name,'Ambrosia Caverns');
      assert.ok(point.y<=here.y);
    }
  }
  const rock={shape:728,movable:true,x:2711,y:379,z:0,id:42};
  const crater={...garden,x:2713,y:372,objects:[rock,{...rock,id:43,y:374,hidden:true}]};
  assert.equal(lead(crater,1,true).approach.focus.id,42);
  assert.deepEqual(lead(crater,2,true).point,{name:'Ambrosia Caverns',x:2711,y:368});
  assert.equal(lead(garden,2,true).contact[0],87);
});

test('The two sides of the barred spur always turn away from the bars',()=>{
  for(const ore of [0,2]){
    const lane={...garden,x:2727,dungeon:true};
    assert.equal(lead({...lane,y:206},ore).caveTurn.y,199);
    assert.equal(lead({...lane,y:208},ore).caveTurn.y,215);
  }
});

test('A resume beyond the secret panel faces a living Hydra without targeting through the wall',()=>{
  const hydra={id:9,actor:true,npc:149,shape:381,hp:50,x:2696,y:315};
  const here={...garden,x:2695,y:312,dungeon:true,objects:[hydra]};
  assert.equal(lead(here).caveTurn.focus.id,hydra.id);
  assert.equal(lead(here,1,true).caveTurn.y,331);
  assert.equal(lead({...here,x:2705}).caveTurn.y,286);
  assert.equal(lead({...here,objects:[{...hydra,hp:0}]}).caveTurn.y,331);
});

test('A pin or a remote view never supplies an Ambrosia turn',()=>{
  const here={...garden,y:191,dungeon:true};
  for(const extra of [{wizardEye:true},{vision:true},{ship:true},{caveMarker:{name:'Cave marker'}}])
    for(const count of [0,2])assert.equal(lead({...here,...extra},count).caveTurn,undefined);
  assert.equal(lead(here).caveTurn.y,183);
  assert.equal(lead(here,2).caveTurn.face,Math.PI);
});

test('A south-facing restart on a corpse at the Ambrosia fork steps down and takes the east bend',t=>{
  const world=installedCaves(t);if(!world)return;
  const base=world.region(2775,175,48),map=createCaveMap();
  const raised=base.objects.filter(o=>o.solid&&!o.door&&o.z===0&&o.h===1);
  function footing(x,y){
    if(!caveTerrain(map,x,y))return -1;
    return raised.some(o=>x>o.x-o.w&&x<=o.x&&y>o.y-o.d&&y<=o.y)?1:0;
  }
  const walker=walkingRoute(null,footing,undefined,map);
  let at={x:2769,y:170,z:1,map:0,dungeon:true,revision:1,hp:30,caveMap:map};
  let bends=0;
  for(let i=0;i<36;i++){
    const scene=surveyAt(base,at);
    at.objects=scene.objects;
    map.survey(scene);
    walker.survey(scene.objects);
    assert.equal(footing(at.x,at.y),at.z);
    if(!walker.running){
      const turn=lead(at).caveTurn;
      assert.ok(walker.explore(at,Math.PI,i*.15,turn));
    }
    const next=walker.update(at,undefined,(i+1)*.15);
    assert.ok(!next.message,next.message);
    if(next.replan){
      assert.equal(at.z,0);
      assert.ok(Math.abs(at.x-2775)<=1);
      assert.ok(Math.abs(at.y-(bends?183:168))<=1);
      if(++bends===2)return;
      continue;
    }
    const x=at.x+next.dx,y=at.y+next.dy,z=footing(x,y);
    assert.ok(z>=0&&Math.abs(at.z-z)<=1);
    at={...at,x,y,z};
  }
  assert.fail('Did not round the east bend into the south passage');
});

// Walk one bend at a time with a fresh notebook. Simulate only the
// player's explicit U/E actions and the corresponding scenery changes.
function walk(base,x,y,back){
  const map=createCaveMap(),locks=[],doors=base.objects.filter(o=>o.door);
  const panel=base.objects.find(o=>o.shape===845&&o.y===293);
  for(const o of doors)o.magicLock=o.locked=(o.frame&3)===3;
  let at={x,y,z:0,map:0,dungeon:true,revision:1,hp:30,caveMap:map},met=back;
  let scene,turn,opening;
  function footing(x,y){
    if(!caveTerrain(map,x,y))return -1;
    const leaf=doors.find(o=>o.x>=x&&o.x-x<o.w&&o.y>=y&&o.y-y<o.d);
    return !leaf?0:leaf.locked||leaf.shape===376?-1:-2;
  }
  const walker=walkingRoute(null,footing,undefined,map,id=>{
    opening=doors.find(o=>o.id===id);
    assert.ok(opening&&!opening.locked);
    return true;
  });
  const context=()=>[at.x,at.y]+' toward '+JSON.stringify(turn);
  for(let i=0;i<520;i++){
    if(!scene||Math.max(Math.abs(at.x-scene.x),Math.abs(at.y-scene.y))>=8){
      scene=surveyAt(base,at);
      at.objects=scene.objects;
      map.survey(scene);
      walker.survey(scene.objects);
    }
    map.walk(at);
    if(!walker.running){
      const step=lead(at,back?2:0,met);
      turn=step.caveTurn;
      assert.ok(turn,context());
      if(turn.pause){
        if(turn.focus){
          assert.equal(turn.focus.id,panel.id);
          assert.equal(turn.face,back?0:Math.PI);
          Object.assign(panel,{shape:828,frame:5,w:1,d:4});
          scene=null;
          continue;
        }
        assert.equal(turn.face,Math.PI);
        assert.equal(at.y,back?191:367);
        assert.ok(Math.abs(at.x-(back?2807:2711))<=1);
        return locks;
      }
      assert.ok(walker.explore(at,Math.PI,i*.15,turn),context());
    }
    const next=walker.update(at,undefined,(i+1)*.15);
    if(next.replan)continue;
    if(next.message){
      assert.match(next.message,/Magically locked/,context());
      const gate=doors.find(o=>o.magicLock&&Math.hypot(o.x-at.x,o.y-at.y)<=5);
      assert.ok(gate,context());
      assert.ok(lead(at,back?2:0,met).magicDoor,context());
      locks.push(gate.y);
      gate.magicLock=gate.locked=false;
      gate.frame-=3;
      scene=null;
      continue;
    }
    if(next.opening){
      Object.assign(opening,{w:1,d:4,shape:376,frame:opening.frame+1});
      scene=null;
      continue;
    }
    const {dx,dy}=next;
    assert.equal(footing(at.x+dx,at.y+dy),0,context());
    at={...at,x:at.x+dx,y:at.y+dy};
    if(at.x===2695&&at.y===294)met=true;
  }
  assert.fail('Loop at '+context());
}

test('Both Ambrosia directions use the two main locks and the carved panel, skipping the locked spur',t=>{
  const world=installedCaves(t);if(!world)return;
  const region=()=>world.region(2750,267,140);
  assert.deepEqual(walk(region(),2807,191,false),[254,319]);
  assert.deepEqual(walk(region(),2711,367,true),[319,254]);
  // Resume against a hinge, in the room beyond the panel, or at the
  // north wall of the barracks with the garden passage out of sight.
  assert.deepEqual(walk(region(),2734,253,false),[254,319]);
  assert.deepEqual(walk(region(),2699,318,false),[319]);
  assert.deepEqual(walk(region(),2703,294,true),[254]);
  assert.deepEqual(walk(region(),2738,226,true),[]);
  assert.deepEqual(walk(region(),2759,233,true),[220]);
});
