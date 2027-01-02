import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worldHost,worldGuest,transferVerb} from '../dist/first-person/multiplayer.js';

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

test('maps and gates use other live players across the world and bind travel to the caller',()=>{
  const {host,guest,packets,engine}=party(),jumps=[];
  engine._u7_fp_travel_to=(...args)=>{jumps.push(args);return 1;};
  const state={...live,players:actors.map(({guest:slot,id,y,z})=>({slot,id,x:slot*800,y,z,map:0,dungeon:slot===2}))};
  host.roster(players.map(p=>({...p,identity:'private'})));
  assert.deepEqual(host.locations(state).map(p=>p.slot),[1,2,3]);
  guest.receive(JSON.stringify(packets[0]));
  function tick(now){
    host.update(now,state,scene,false,'');
    const packet=packets.findLast(p=>p.slot===1);
    guest.receive(JSON.stringify(packet));
    return guest.read();
  }
  const {light}=tick(200);
  assert.deepEqual(light.players.map(p=>[p.slot,p.name,p.x]),[[0,'Player 0',0],[2,'Player 2',1600],[3,'Player 3',2400]]);
  assert.ok(light.players[1].dungeon);
  assert.ok(light.players.every(p=>!('identity' in p)));
  for(const [id,slot] of [[21,1],[22,3],[23,4]]){
    assert.ok(guest.request(29,id,slot));
    assert.equal(tick(300+slot*100).receipt.result,-1);
  }
  assert.ok(guest.request(29,22,2));
  assert.equal(tick(800).receipt.result,1);
  assert.equal(host.travel(1,21,state),1);
  assert.deepEqual(jumps,[[1,2,22],[0,1,21]]);
  state.players[2].aboard=1;
  assert.equal(host.locations(state)[1].aboard,1,'passengers stay on the map');
  assert.equal(host.travel(2,22,state),-1,'only a known vehicle can receive a gate');
  state.players[2].vehicle=71;
  state.vehicles=[{id:71,kind:'cart',pilot:2,crew:[{slot:2,id:22},{slot:3,id:23}],x:1600,y:40,z:0,map:0}];
  const aboard=tick(880).light;
  assert.equal(aboard.players[1].vehicle,71);
  assert.deepEqual(aboard.vehicles[0].crew,[{slot:2,id:22,name:'Player 2'},{slot:3,id:23,name:'Player 3'}]);
  assert.equal(aboard.vehicles[0].pilot,2);
  assert.equal(host.travel(2,22,state),1);
  assert.deepEqual(jumps.at(-1),[0,2,22]);
  host.roster(players.slice(0,2));
  assert.equal(host.travel(2,22,state),-1);
  const after=tick(990).light;
  assert.deepEqual(after.players.map(p=>p.slot),[0]);
  assert.deepEqual(after.vehicles,[]);
});

test('all empty vehicles reach guests and only the current parked handle can be used for travel',()=>{
  const {host,guest,packets,engine}=party(),gates=[];
  engine._u7_fp_vehicle_gate=(...args)=>{gates.push(args);return 1;};
  const vehicles=[14,15,17,18,19,44,28,29,0].map((quality,i)=>({
    id:80+i,quality,kind:i<6?'ship':i<8?'cart':'carpet',x:2100+i,y:100,z:0,map:0,parked:1,pilot:-1,crew:[]
  }));
  const state={...live,vehicles};
  guest.receive(JSON.stringify(packets[0]));
  function tick(now){
    host.update(now,state,scene,false,'');
    guest.receive(JSON.stringify(packets.at(-1)));
    return guest.read();
  }
  assert.deepEqual(tick(200).light.vehicles,vehicles);
  assert.ok(guest.request(36,88,3,700,900,12));
  assert.equal(tick(300).receipt.result,1);
  assert.deepEqual(gates,[[1,88]],'caller is bound to the connection and only a marker id is used');
  assert.ok(guest.request(36,88));
  Object.assign(vehicles[8],{parked:0,pilot:0,crew:[{slot:0,id:20}]});
  assert.equal(tick(400).receipt.result,-1);
  assert.equal(host.travelVehicle(88,state),-1);
  host.roster(players.slice(0,1));
  assert.equal(host.travelVehicle(85,state),1,'host can recover a ship after the last guest left');
  assert.deepEqual(gates,[[1,88],[0,85]]);
});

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

test('a direct change of identity in the same slot drops previous input, prompts and scenery',()=>{
  const {engine,commands}=party(),names=[],packets=[],requests=[];
  const ccall=engine.ccall;
  engine._u7_fp_guest_name=()=>{};
  engine.ccall=(name,type,args,values)=>name==='u7_fp_guest_name'
    ?names.push(values):ccall(name,type,args,values);
  engine._u7_fp_guest_request=(...args)=>requests.push(args);
  let prompt;
  const remote={
    roster(next){if(!next.some(p=>p.slot===1))prompt=null;},
    snapshot(slot){return slot===1?prompt:null;}
  };
  const host=worldHost(engine,p=>packets.push(JSON.parse(p.data)),remote);
  const roster=identity=>[players[0],{...players[1],identity}];
  const first='a'.repeat(32),second='b'.repeat(32);
  host.roster(roster(first));
  host.update(100,live,scene,false,'');
  commands.length=0;
  const act=serial=>JSON.stringify({type:'act',serial,verb:22,id:0,arg:-1,x:0,y:0,z:0});
  host.input(1,act(8),101);
  host.input(1,'[4,1,2,33]',102);
  prompt={kind:'speech',slot:1,serial:55,text:'Previous conversation'};
  host.roster(roster(first));
  assert.deepEqual(commands,[],'an unchanged roster keeps the connection');
  host.roster(roster(second));
  host.update(110,live,scene,false,'');
  assert.deepEqual(commands,[[1,0,-1,0,0,0],[1,1,-1,0,0,0]]);
  assert.deepEqual(names,[[1,'Player 1',first],[1,'Player 1',second]]);
  assert.equal(packets.length,2);
  assert.ok(packets[1].scene.reset);
  assert.equal(packets[1].prompt,undefined);
  assert.equal(packets[1].receipt,undefined);
  assert.deepEqual(requests,[]);
  host.input(1,act(1),111);
  host.update(200,live,scene,false,'');
  assert.deepEqual(requests,[[1,1,22,0,-1,0,0,0]],'the new guest starts a fresh request sequence');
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

test('three concurrent conversations stay private while the fourth player moves',()=>{
  const {engine,commands}=party();
  const enabled=[],packets=[];
  engine._u7_fp_coop=flag=>enabled.push(flag);
  engine._u7_fp_talking=slot=>slot===0;
  const remote={roster(){},snapshot:slot=>slot<3?{kind:'speech',slot,serial:100+slot,text:'Page '+slot}:null};
  const host=worldHost(engine,p=>packets.push([p.slot,JSON.parse(p.data)]),remote);
  host.roster(players.slice(0,1));
  host.roster(players);
  host.update(102,{...live,locked:1},scene,false,'A question only the host can hear.');
  host.input(3,'[4,1,0,0]',120);
  host.update(202,{...live,locked:1},scene,false,'A question only the host can hear.');
  assert.deepEqual(commands.at(-1),[3,1,4,1,0,0]);
  assert.deepEqual(packets.slice(0,3).map(([slot])=>slot),[1,2,3]);
  for(const [slot,packet] of packets){
    assert.equal(packet.prompt?.text,slot<3?'Page '+slot:undefined);
    assert.equal(packet.line,'');
    assert.equal(packet.paused,false);
  }
  host.close();
  assert.deepEqual(enabled,[1,0]);
});

test('the host executes each guest request once and returns private results even across skipped renders',()=>{
  const {guest,host,packets,engine}=party();
  guest.receive(JSON.stringify(packets.shift()));
  guest.read();
  host.roster(players);
  const requests=[],ccall=engine.ccall;
  engine._u7_fp_guest_request=(...args)=>{requests.push(args);return 1;};
  engine.ccall=(name,type,args,values)=>{
    const [slot]=values;
    if(name==='u7_fp_guest_pack'){
      assert.equal(slot,1);
      return '{"items":[{"id":43}]}';
    }
    if(name==='u7_fp_guest_grimoire'){
      assert.deepEqual(values,[1,72]);
      return '{"id":72,"spells":[]}';
    }
    const state=JSON.parse(ccall(name,type,args,values));
    if(requests.length&&slot===1)Object.assign(state,{ack:requests.at(-1)[1],result:1,spellbook:72});
    return JSON.stringify(state);
  };
  function tick(now){
    host.update(now,live,scene,false,'');
    for(const p of packets.splice(0)){
      if(p.slot===1)guest.receive(JSON.stringify(p));
      else assert.equal(p.receipt,undefined);
    }
  }
  const action={type:'act',serial:1,slot:2,verb:22,id:0,arg:-1,x:0,y:0,z:0};
  for(const bad of [{type:'save'},{verb:99},{arg:1.5},{id:-1},{x:2**32}]){
    host.input(1,JSON.stringify({...action,...bad}),101);
  }
  tick(200);
  assert.equal(requests.length,0);
  assert.equal(guest.request(22),true);
  assert.equal(guest.request(21,12),false);
  tick(300);
  tick(400);
  host.input(1,JSON.stringify(action),450);
  tick(500);
  assert.deepEqual(requests,[[1,1,22,0,-1,0,0,0]]);
  assert.deepEqual(guest.read().receipt.pack.items,[{id:43}]);
  assert.equal(guest.pending,false);
  guest.request(26,0,1);
  tick(600);
  tick(700);
  const receipt=guest.read().receipt;
  assert.equal(receipt.book.id,72);
  assert.ok(receipt.bookmark);
  guest.request(27,72,4,4);
  tick(800);
  tick(900);
  assert.equal(guest.read().receipt.spell,4);
});

test('a guest passes one named companion to another player and each gets their own party',()=>{
  const {guest,host,packets,engine}=party(),other=worldGuest(2),orders=[];
  guest.receive(JSON.stringify(packets.shift()));
  const state={...live,companions:[{id:0},{id:77,name:'Dupre'}],
    players:actors.map(({guest:slot,id,x,y,z})=>({slot,id,x,y,z,map:0}))};
  host.roster(players.slice(0,3));
  const bard={id:42,name:'Iolo',transferNear:1},ranger={id:43,name:'Shamino',transferNear:1};
  const ccall=engine.ccall;
  engine.ccall=(name,type,args,values)=>{
    const frame=JSON.parse(ccall(name,type,args,values));
    if(!frame.ready)return JSON.stringify(frame);
    const giving=values[0]===1;
    frame.companions=[{id:0},...(giving?[ranger]:[])];
    if(giving===!orders.length)frame.companions.push(bard);
    if(giving&&orders.length)Object.assign(frame,{ack:orders[0][1],result:1});
    return JSON.stringify(frame);
  };
  engine._u7_fp_guest_request=(...order)=>{orders.push(order);return 1;};
  function tick(now){
    host.update(now,state,scene,false,'');
    for(const packet of packets.splice(0)){
      assert.ok(!packet.scene?.base.companions);
      (packet.slot===1?guest:other).receive(JSON.stringify(packet));
    }
  }
  tick(200);
  assert.deepEqual(guest.read().light.companions,[{id:0},ranger,bard]);
  assert.deepEqual(other.read().light.companions,[{id:0}]);
  assert.ok(guest.request(transferVerb,bard.id,2,actors[2].id));
  tick(300);
  tick(400);
  assert.deepEqual(orders,[[1,1,37,42,2,22,0,0]]);
  const sender=guest.read(),receiver=other.read();
  assert.equal(sender.receipt.result,1);
  assert.deepEqual(sender.light.companions,[{id:0},ranger]);
  assert.deepEqual(receiver.light.companions,[{id:0},bard]);
  assert.ok(!receiver.receipt);
  engine.follow=true;
  tick(500);
  assert.equal(guest.read().light.companions,undefined);
});

test('recovery and reloading a save cancel requests for the previous character',()=>{
  const {guest,host,packets,engine,reload}=party();
  const receive=()=>guest.receive(JSON.stringify(packets.at(-1)));
  receive();
  guest.request(22);
  engine.follow=true;
  host.update(200,live,scene,false,'');
  receive();
  assert.equal(guest.pending,false);
  engine.follow=false;
  host.update(300,live,scene,false,'');
  receive();
  guest.request(21,12);
  reload();
  host.update(400,{...live,revision:2},{...scene,revision:2},false,'');
  receive();
  assert.equal(guest.read().receipt,null);
  assert.equal(guest.request(22),true);
});

test('a guest can request sleep and wake the group while a local chart closes',()=>{
  const {engine}=party(),requests=[],wakes=[],closed=[];
  const call=engine.ccall;
  let prompt,resting=false;
  engine._u7_fp_guest_request=(...args)=>{requests.push(args);return 1;};
  engine._u7_fp_wait_hours=n=>wakes.push(n);
  engine.ccall=(...args)=>JSON.stringify({...JSON.parse(call(...args)),
    ...resting&&{ack:1,result:1,asleep:1,waitHours:3,locked:1}});
  const remote={roster(){},snapshot:slot=>slot===2?prompt:null,reply:(...args)=>closed.push(args)};
  const host=worldHost(engine,p=>clients[p.slot].receive(p.data),remote);
  const clients=players.map(({slot})=>worldGuest(slot,p=>host.input(slot,p.data,101)));
  host.roster(players);
  host.update(100,live,scene,false,'');
  clients[1].command({type:'wake'});
  assert.deepEqual(wakes,[]);
  assert.ok(clients[1].request(28,12,3));
  host.update(200,live,scene,false,'');
  assert.deepEqual(requests,[[1,1,28,12,3,0,0,0]]);
  resting=true;
  prompt={kind:'map',local:true,slot:2,serial:9};
  host.update(300,live,scene,false,'');
  assert.deepEqual(closed,[[2,{type:'reply',serial:9,cancel:true}]]);
  for(const client of clients.slice(1)){
    const {light}=client.read();
    assert.ok(light.asleep&&light.locked&&!light.paused);
    assert.equal(light.waitHours,3);
    assert.equal(light.prompt,null);
  }
  clients[2].command({type:'wake'});
  assert.deepEqual(wakes,[-1]);
});

test('an offline withdrawal updates the guest pack once and closes access when the owner returns',()=>{
  const {guest,host,packets,engine}=party(),calls=[];
  const ccall=engine.ccall,dagger={id:105,shape:594},key={id:231,shape:641,shared:true};
  const offline=[{id:17,name:'Mira',items:[dagger]}],items=[];
  let ack,result;
  engine._u7_fp_guest_request=(slot,serial,verb,id,arg)=>{
    calls.push([slot,verb,id,arg]);
    if(verb===38)items.push(offline[0].items.pop());
    ack=serial;result=1;
    return 1;
  };
  engine.ccall=(name,...args)=>name==='u7_fp_guest_pack'
    ?JSON.stringify({items,offline,shared:[key]})
    :JSON.stringify({...JSON.parse(ccall(name,...args)),ack,result});
  const tick=now=>{
    host.update(now,live,scene,false,'');
    for(const packet of packets.splice(0))guest.receive(JSON.stringify(packet));
    return guest.read();
  };
  tick(100);
  guest.request(22);
  tick(200);
  const opened=tick(300).receipt.pack;
  assert.deepEqual(opened.offline,offline);
  assert.deepEqual(opened.shared,[key]);
  guest.request(38,dagger.id,17);
  tick(400);
  const taken=tick(500).receipt;
  assert.equal(taken.verb,38);
  assert.deepEqual(taken.pack.items,[dagger]);
  assert.deepEqual(taken.pack.offline[0].items,[]);
  assert.deepEqual(calls,[[1,22,0,-1],[1,38,105,17]]);
  offline.length=0;
  assert.deepEqual(tick(1200).pack.offline,[]);
});

test('a gift refreshes the receiving player’s open pack and stops polling when closed',()=>{
  const {guest,host,packets,engine}=party();
  const ccall=engine.ccall,items=[];
  let reads=0,ack;
  engine._u7_fp_guest_request=(slot,serial)=>{ack=serial;return 1;};
  engine.ccall=(name,...args)=>{
    if(name==='u7_fp_guest_pack'){
      reads++;
      return JSON.stringify({items});
    }
    return JSON.stringify({...JSON.parse(ccall(name,...args)),ack,result:1});
  };
  const tick=now=>{
    host.update(now,live,scene,false,'');
    for(const packet of packets.splice(0))guest.receive(JSON.stringify(packet));
  };
  tick(100);
  guest.request(22);
  tick(200);
  tick(300);
  assert.deepEqual(guest.read().receipt.pack.items,[]);
  items.push({id:7});
  tick(1100);
  tick(1200);
  assert.deepEqual(guest.read().pack.items,items);
  assert.equal(reads,2);
  guest.command({type:'packClosed'});
  tick(2000);
  assert.equal(reads,2);
});
