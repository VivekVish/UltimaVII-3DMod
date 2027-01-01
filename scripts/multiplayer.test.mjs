import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worldHost,worldGuest} from '../dist/first-person/multiplayer.js';

const players=[0,1,2,3].map(slot=>({slot,name:'Player '+slot}));
const actors=players.map(({slot})=>({id:20+slot,guest:slot,actor:1,x:80+slot,y:40,z:0,frame:0}));
const live={ready:1,revision:1,map:0,radius:52,x:80,y:40,z:0,hero:actors[0],objects:actors.slice(1)};
const scene={...live,cells:new Uint16Array(105**2),objects:[{id:12,door:1,frame:1},{id:36,shape:98},...live.objects]};
function party(){
  const packets=[],commands=[];
  let stones=scene.objects.slice(0,2),shift=0,revision=1;
  const engine={
    _u7_fp_guest:(...args)=>commands.push(args),
    ccall(name,type,args,[slot,detail]){
      assert.equal(name,'u7_fp_guest_state');
      if(engine.follow)return '{"ready":0}';
      const hero={...actors[slot],x:slot*400+shift};
      const objects=[{...actors[0],host:1},...actors.slice(1).filter(o=>o.guest!==slot)];
      if(detail){
        engine.fpGround=new Uint16Array(105**2).fill(slot);
        engine.fpSceneProps=[];
        objects.push(...stones);
      }
      return JSON.stringify({...live,hero,x:hero.x,objects,revision});
    }
  };
  const host=worldHost(engine,packet=>packets.push({slot:packet.slot,...JSON.parse(packet.data)}));
  const guest=worldGuest(1,packet=>host.input(1,packet.data,101));
  host.roster(players.slice(0,2));
  host.update(100,live,scene,false,'');
  return {host,guest,packets,commands,engine,change(next){stones=next;},move(n){shift=n;},reload(){revision++;}};
}

test('guest scenes keep ordered deltas, even across skipped renders and late joins',()=>{
  const {guest,host,packets,change,move,reload}=party();
  const later=[{id:37,shape:101},scene.objects[1]];
  change(later);
  host.update(2500,live,scene,false,'');
  assert.equal(packets[1].scene.cells,undefined);
  assert.deepEqual(packets[1].scene.changed,[later[0]]);
  assert.deepEqual(packets[1].objects,[],'stationary people need no retransmission');
  host.update(2600,live,scene,true,'Waiting for a reply.');
  assert.equal(packets[2].scene,undefined);
  for(const p of packets)guest.receive(JSON.stringify(p));
  const sample=guest.read();
  assert.deepEqual(sample.scene.objects.map(o=>o.id),[37,36,20,22,23]);
  assert.equal(sample.light.hero.id,21);
  assert.equal(sample.light.paused,true);
  assert.equal(sample.light.caption,'Waiting for a reply.');
  assert.deepEqual(sample.light.objects.map(o=>o.id),[20,22,23]);
  assert.equal(guest.read(),undefined);

  host.roster(players);
  host.update(2620,live,scene,true,'Waiting for a reply.');
  assert.deepEqual(packets.slice(3).map(p=>p.slot),[2,3]);
  for(const p of packets.slice(3)){
    const client=worldGuest(p.slot);
    client.receive(JSON.stringify(p));
    const sample=client.read();
    assert.equal(sample.light.hero.guest,p.slot);
    assert.equal(sample.scene.x,p.slot*400);
    assert.equal(sample.scene.cells[0],p.slot);
  }
  move(100);
  host.update(2800,live,scene,false,'');
  guest.receive(JSON.stringify(packets.at(-3)));
  const moved=guest.read();
  assert.equal(moved.scene.x,500);
  assert.equal(moved.light.x,500);
  reload();
  host.update(2950,{...live,revision:2},{...scene,revision:2},false,'');
  assert.equal(packets.at(-1).scene.reset,true);
  assert.equal(packets.at(-1).scene.changed.length,2);
});

test('following the host and slot reuse discard the previous view',()=>{
  const {guest,host,packets,engine}=party();
  guest.receive(JSON.stringify(packets[0]));
  engine.follow=true;
  host.update(200,live,scene,false,'');
  guest.receive(JSON.stringify(packets[1]));
  const riding=guest.read();
  assert.equal(riding.light.follow,true);
  assert.equal(riding.scene.x,live.x);
  engine.follow=false;
  host.update(300,live,scene,false,'');
  assert.ok(packets[2].scene.reset);
  guest.receive(JSON.stringify(packets[2]));
  assert.equal(guest.read().light.x,400);
  host.roster(players.slice(0,1));
  host.roster(players.slice(0,2));
  host.update(310,live,scene,false,'');
  assert.ok(packets[3].scene.reset);
  const fresh=worldGuest(1);
  fresh.receive(JSON.stringify(packets[3]));
  assert.ok(fresh.read().scene.cells.length);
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
  guest.drive(650,-1,false,3);
  host.input(1,'[-1,0,3,0]',650);
  host.update(700,live,scene,false,'');
  assert.deepEqual(commands.at(-1),[1,1,-1,0,3,0]);
  host.close();
  assert.deepEqual(commands.at(-1),[1,0,-1,0,0,0]);
  assert.ok(commands.every(([slot])=>slot===1));
});
