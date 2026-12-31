import {test} from 'node:test';
import assert from 'node:assert/strict';
import {travelTime} from '../dist/first-person/travel-time.js';

const carpet={id:1,carpet:1},ship={id:2};
const iolo={id:41,name:'Iolo',hp:10},shamino={id:52,name:'Shamino',hp:15};
const start={ready:true,x:0,y:0,z:0,hp:20,companions:[{id:0,hp:20},iolo,shamino]};
const enemy={hostile:1,hp:10,x:3,y:0,z:0,schedule:0,incomingMs:100};

for(const fast of [false,true]){
  const mode=fast?'Pass Time':'Normal travel';
  test(mode+' ignores only the HP lost to poison for each traveller',()=>{
    const engine={},travel=travelTime(engine);
    if(fast)travel.start(start);
    const tick={...start,hp:19,poisonLoss:1,companions:[
      {id:0,hp:19,poisonLoss:1,poisoned:1},{...iolo,hp:8,poisonLoss:2,poisoned:1},shamino]};
    assert.equal(travel.check(tick,{before:start}),undefined);
    travel.advance(100);
    assert.equal(engine.fpHurry,fast);
    const next={...tick,hp:17,poisonLoss:3,companions:[
      {id:0,hp:17,poisonLoss:3},shamino,{...iolo,hp:7,poisonLoss:3,poisoned:1}]};
    assert.equal(travel.check(next,{before:tick}),undefined);
    // A hit alongside a poison tick, a hit on a different party member,
    // and a later hit while still poisoned must all pause the route.
    assert.match(travel.check({...next,hp:16},{before:tick}).message,/You took damage/);
    const hit={...next,companions:next.companions.map(p=>p.id===iolo.id?{...p,hp:6}:p)};
    assert.match(travel.check(hit,{before:tick}).message,/Iolo took damage/);
    assert.match(travel.check(hit,{before:next}).message,/Iolo took damage/);
    const other={...tick,companions:[...tick.companions.slice(0,2),{...shamino,hp:14}]};
    assert.match(travel.check(other,{before:start}).message,/Shamino took damage/);
  });

  test(mode+' continues through warnings and misses on foot, at sea and in flight',()=>{
    for(const vessel of [null,ship,carpet]){
      const before={...start,ship:vessel,z:vessel?.carpet?10:0};
      const engine={},travel=travelTime(engine);
      if(fast)travel.start(before);
      const warning={...before,combat:1,objects:[{...enemy,aboard:!!vessel}],
        fireFrom:0,wallArrows:1,incomingFire:2,deathBolt:3};
      assert.equal(travel.check(warning,{before}),undefined);
      travel.advance(100);
      assert.equal(engine.fpHurry,fast);
      assert.match(travel.check({...warning,hp:19},{before:warning}).message,/You took damage/);
      travel.stop();
      assert.equal(engine.fpHurry,false);
    }
  });

  test(mode+' tracks each companion across healing, status changes and roster changes',()=>{
    const travel=travelTime({});
    if(fast)travel.start(start);
    const healed={...start,companions:[{...shamino,asleep:1},{...iolo,hp:13},{id:83,hp:1}]};
    assert.equal(travel.check(healed,{before:start}),undefined);
    const hurt={...healed,companions:[{...iolo,hp:12,near:false},shamino]};
    assert.match(travel.check(hurt,{before:healed}).message,/Iolo took damage · Route paused/);
    travel.stop();
    if(fast)travel.start(hurt);
    assert.equal(travel.check({...hurt,fireFrom:0},{before:hurt}),undefined);
  });
}

test('Only a confirmed death counts when a companion leaves the roster between samples',()=>{
  const before={...start,objects:[{party:1,id:iolo.id,npc:1}]};
  const after={...start,companions:[start.companions[0],shamino]};
  const travel=travelTime({_u7_fp_dead:npc=>npc===1});
  assert.match(travel.check(after,{before}).message,/Iolo died · Route paused/);
  assert.equal(travelTime({_u7_fp_dead:()=>false}).check(after,{before}),undefined);
});

test('Pass Time still respects travel interruptions and lets a charted ship try a detour',()=>{
  const travel=travelTime({});
  travel.start({...start,ship:carpet});
  assert.match(travel.check({...start,ship:{...carpet,blocked:1}}).message,/Flight blocked/);
  travel.start({...start,ship});
  const blocked={...start,ship:{...ship,blocked:1}};
  assert.match(travel.check(blocked).message,/Passage blocked/);
  assert.equal(travel.check(blocked,{sailing:true}),undefined);
  assert.match(travel.check({...blocked,hp:19},{sailing:true}).message,/You took damage/);
  assert.match(travel.check({...start,ship,locked:1}).message,/Travel interrupted/);
});
