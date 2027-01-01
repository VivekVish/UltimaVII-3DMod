import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worldHost,worldGuest} from '../dist/first-person/multiplayer.js';

const players=[0,1,2,3].map(slot=>({slot,name:'Player '+slot}));
const actors=players.map(({slot})=>({id:20+slot,guest:slot,actor:1,x:80+slot,y:40,z:0,frame:0}));
const live={ready:1,revision:1,map:0,radius:52,x:80,y:40,z:0,hero:actors[0],objects:actors.slice(1)};
const scene={...live,cells:new Uint16Array(105**2),objects:[{id:12,door:1,frame:1},{id:36,shape:98},...live.objects]};
function party(){
  const packets=[],commands=[];
  const host=worldHost({_u7_fp_guest:(...args)=>commands.push(args)},packet=>packets.push(JSON.parse(packet.data)));
  const guest=worldGuest(1,packet=>host.input(1,packet.data,101));
  host.roster(players.slice(0,2));
  host.update(100,live,scene,false,'');
  return {host,guest,packets,commands};
}

test('ordered scene deltas survive skipped renders, a late join and a host reload',()=>{
  const {guest,host,packets}=party();
  const later={...scene,objects:[{id:37,shape:101},scene.objects[1]]};
  host.update(200,live,later,false,'');
  assert.equal(packets[1].scene.cells,undefined);
  assert.deepEqual(packets[1].scene.changed,[later.objects[0]]);
  host.update(300,live,later,true,'Waiting for a reply.');
  assert.equal(packets[2].scene,undefined);
  for(const p of packets)guest.receive(JSON.stringify(p));
  const sample=guest.read();
  assert.deepEqual(sample.scene.objects.map(o=>o.id),[37,36,21,22,23]);
  assert.equal(sample.light.hero.id,21);
  assert.equal(sample.light.paused,true);
  assert.equal(sample.light.caption,'Waiting for a reply.');
  assert.deepEqual(sample.light.objects.map(o=>o.id),[22,23,20]);
  assert.equal(guest.read(),undefined);

  host.roster(players);
  host.update(320,live,later,false,'');
  for(const {slot} of players.slice(1)){
    const client=worldGuest(slot);
    client.receive(JSON.stringify(packets[2]));
    assert.equal(client.read(),undefined,'ignore movement before a baseline');
    client.receive(JSON.stringify(packets[3]));
    const sample=client.read();
    assert.equal(sample.light.hero.guest,slot);
    assert.deepEqual(sample.scene.cells,later.cells);
  }
  host.update(450,{...live,revision:2},{...scene,revision:2},false,'');
  assert.equal(packets.at(-1).scene.reset,true);
  assert.equal(packets.at(-1).scene.changed.length,2);
});

test('the host bounds guest input, preserves clicks, stops stale walks and releases slots',()=>{
  const {host,guest,commands}=party();
  guest.drive(101,2,true,2,12);
  guest.drive(102,6,false);
  for(const data of ['{','[12,1,0,0]','[0,0,4,12]','[0,0,2,-1]','[0.1,0,1,1]','{"slot":0}']){
    host.input(1,data,103);
  }
  host.input(3,'[4,0,0,0]',104);
  host.update(200,live,scene,false,'');
  assert.deepEqual(commands.at(-1),[1,1,6,0,2,12]);
  host.update(300,live,scene,false,'');
  assert.deepEqual(commands.at(-1),[1,1,6,0,0,0]);
  host.update(600,live,scene,false,'');
  assert.deepEqual(commands.at(-1),[1,1,-1,0,0,0]);
  host.close();
  assert.deepEqual(commands.at(-1),[1,0,-1,0,0,0]);
  assert.ok(commands.every(([slot])=>slot===1));
});
