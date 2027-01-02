// Visit three distant parked vehicles in a fresh in-memory campaign.
// Only the fixture grants deeds and places the players at their departure
// points. All boarding, movement, helm changes and gates use the game API.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {setupDom} from './dom.mjs';
import {loadEngine} from './engine.mjs';
import {root} from './engine-profile.mjs';
import {installUsecodeFixes} from '../dist/first-person/usecode-fixes.js';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {createSaveStore} from '../dist/first-person/save-store.js';
import {createChronicle} from '../dist/first-person/chronicle.js';

function prepare(fs,carts,split){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const deed=q=>[0x14,0x13,...push(q),...push(797),0x13,0x39,0x2c,0,5];
  const move=(x,y,z)=>[...push(z),...push(y),...push(x),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  function use(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
    const size=8+body.length;
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),id&255,id>>8,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
  }
  if(split){
    // Assemble seven real companions on foot in Trinsic before connecting.
    const recruit=(n,i)=>[
      0x14,...push(2211+i%3),...push(1075+Math.floor(i/3)),0x1e,3,0,...push(-n),0x39,0x3e,0,2,
      ...push(-n),0x39,0x1e,0,1,...push(31),...push(-n),0x39,0x1d,0,2
    ];
    use(0x401,[...deed(44),...[1,3,4,5,7,8,9].flatMap(recruit)]);
  }else use(0x401,[...deed(28),...deed(carts?29:44),...(carts?[]:move(1047,2072,2))]); // Iolo
  if(!carts)use(594,move(2188,1306,1)); // Dagger
  use(587,move(624,1049,0)); // Boots
}

async function session(saveDir,mode){
  const carts=mode==='carts';
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    const saves=createSaveStore(game);
    const history=createChronicle(game,s=>s);
    prepare(game.FS,carts,mode==='split');
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    function view(slot){
      if(slot)return read('guest_state',slot,0);
      const state=read('state',0);
      if(state.ready)history.observeTravel(state,state.objects);
      return state;
    }
    const actor=state=>(state.hero??state.ship.captain).id;
    const player=slot=>actor(view(slot));
    const active=(state=view(0))=>(state.vehicles??[]).filter(v=>!v.parked);
    const vehicle=(kind,quality)=>active().find(v=>v.kind===kind&&(!quality||v.quality===quality));
    const gate=slot=>view(0).moongates?.find(g=>g.slot===slot);
    const drive=(slot,heading=-1)=>game._u7_fp_guest(slot,1,heading,1,0,1);
    const host=(dx=0,dy=0)=>game._u7_fp_move(dx,dy,1,1,0,1);
    const position=v=>[v.x,v.y,v.z];
    const stop=()=>{host();for(const s of [1,2,3])drive(s);};
    const Pilot=30,Board=31,RequestHelm=32,GiveHelm=33,LeaveDeck=34,Park=35;
    let serial=0;
    async function until(check,label){
      const deadline=Date.now()+10000;
      do{
        await delay(16);
        assert.equal(window.ultimaStartup.failed,false);
        if(check())return;
      }while(Date.now()<deadline);
      assert.fail('Timed out waiting for '+label);
    }
    async function join(slot){
      drive(slot);
      await until(()=>view(slot).ready,'player '+slot);
    }
    async function setup(shape,x){
      const item=read('pack',0).items.find(o=>o.shape===shape);
      assert.equal(game._u7_fp_item(7,item.id,-1),1);
      await until(()=>view(0).x===x&&!view(0).locked,'setup item '+shape);
    }
    async function command(slot,verb,id,arg=-1,expected=0){
      const n=++serial;
      const queued=slot?game._u7_fp_guest_request(slot,n,verb,id,arg,expected,0,0):game._u7_fp_crew(n,verb,id,arg,expected);
      assert.equal(queued,1,'queue action '+verb+' by '+slot);
      await until(()=>slot?view(slot).ack===n:view(0).crewSerial===n,'action '+verb+' by '+slot);
      return slot?view(slot).result:view(0).crewResult;
    }
    async function take(slot,kind,shape,quality){
      const here=view(slot),distance=o=>Math.hypot(here.x-o.x,here.y-o.y);
      const part=sceneSnapshot(game,slot).objects.filter(o=>o.shape===shape&&(!quality||o.quality===quality))
        .sort((a,b)=>distance(a)-distance(b))[0];
      assert.ok(part,'find controls of '+kind);
      assert.equal(await command(slot,Pilot,part.id),1,'start '+kind+' at '+position(here));
      const v=vehicle(kind,quality);
      assert.equal(v.pilot,slot);
      assert.deepEqual(v.crew,[{slot,id:player(slot)}]);
      assert.equal(view(slot).ship.id,v.id);
      return v;
    }
    function checkCrew(kind,pilot,...slots){
      const state=view(0),v=active(state).find(o=>o.kind===kind);
      assert.equal(v.pilot,pilot);
      assert.deepEqual(v.crew.map(p=>p.slot),slots);
      for(const {slot,id} of v.crew){
        const live=view(slot);
        assert.equal(actor(live),id);
        assert.equal(live.ship.id,v.id);
        assert.equal(state.players.find(p=>p.slot===slot).vehicle,v.id);
      }
    }
    async function recovery(cart,ship,carpet){
      function vacant(kind,quality){
        const entries=(view(0).vehicles??[]).filter(v=>v.kind===kind&&(!quality||v.quality===quality));
        assert.equal(entries.length,1,'one map marker for '+kind);
        const [v]=entries;
        assert.ok(v.parked&&Number.isInteger(v.id)&&v.id>0);
        assert.equal(v.pilot,-1);
        assert.deepEqual(v.crew,[]);
        assert.equal(v.map,0);
        return v;
      }
      async function reclaim(slot,v){
        const identity=player(slot),origin=position(view(slot));
        assert.equal(game._u7_fp_vehicle_gate(slot,v.id),1,'gate to '+v.kind);
        assert.equal(gate(slot).phase,1);
        assert.deepEqual(position(view(slot)),origin,'traveller waits for the gate');
        await until(()=>gate(slot)?.phase!==1,'reclaim '+v.kind);
        assert.equal(gate(slot).phase,2);
        checkCrew(v.kind,slot,slot);
        const current=vehicle(v.kind,v.quality);
        assert.deepEqual([current.x,current.y],[v.x,v.y]);
        assert.equal(player(slot),identity,'same character at arrival');
        assert.ok(!view(0).vehicles.some(p=>p.parked&&p.id===v.id),'parked marker removed');
        return current;
      }

      // Both pilots disconnect while the host stands at the carpet and
      // the only remaining guest is in Trinsic, far from either vehicle.
      assert.equal(await command(0,Park,carpet.id),1);
      await until(()=>{drive(1,0);return vehicle('cart').y<cart.y;},'drive north');
      drive(1);
      await until(()=>{drive(2,2);return vehicle('ship').x>=ship.x+18;},'clear the pier');
      drive(2);
      const atSea=position(vehicle('ship')),onRoad=position(vehicle('cart'));
      for(const slot of [1,2])game._u7_fp_guest(slot,0,-1,0,0,0);
      await until(()=>!active().length,'unattended vessels');
      const emptyShip=vacant('ship',44),emptyCart=vacant('cart',28),rug=vacant('carpet');
      assert.deepEqual(position(emptyShip),atSea);
      assert.deepEqual(position(emptyCart),onRoad);
      assert.deepEqual(position(rug),[carpet.x,carpet.y,0]);
      assert.ok(game._u7_fp_vehicle_gate(3,0)<0,'unknown marker');
      const afloat=await reclaim(3,emptyShip);
      await until(()=>{drive(3,2);return vehicle('ship').x>afloat.x;},'sail the recovered ship');
      drive(3);
      const nextStop=position(vehicle('ship'));
      assert.equal(await command(3,Park,afloat.id),1);
      const parked=vacant('ship',44);
      assert.deepEqual(position(parked),nextStop);
      assert.notEqual(parked.id,emptyShip.id);
      assert.ok(game._u7_fp_vehicle_gate(0,emptyShip.id)<0,'old stop cannot redirect to a new berth');
      const wheels=await reclaim(0,emptyCart);
      assert.equal(await command(0,Park,wheels.id),1);
      const flight=await reclaim(3,rug);
      assert.ok(flight.z>0,'carpet takes off');
      assert.equal(await command(3,Park,flight.id),1);

      // No one is near the vessel when the host saves, reloads and
      // two players select the same destination from their maps.
      await saves.request(1,false,'Vessels at rest',{});
      await saves.request(1,true,'',{});
      game._u7_fp_coop(1);
      await join(3);
      await until(()=>!view(0).locked&&!view(3).locked,'ready after load');
      const loaded=vacant('ship',44);
      assert.deepEqual(position(loaded),nextStop);
      assert.deepEqual(position(vacant('cart',28)),onRoad);
      assert.deepEqual(position(vacant('carpet')),position(rug));
      const origins=[position(view(0)),position(view(3))];
      const attempts=[0,3].map(slot=>game._u7_fp_vehicle_gate(slot,loaded.id));
      assert.equal(attempts[0],1);
      await until(()=>[0,3].every(slot=>gate(slot)?.phase!==1),'settle competing gates');
      const winner=vehicle('ship',44)?.pilot;
      assert.ok(winner===0||winner===3);
      const loser=winner===0?3:0;
      checkCrew('ship',winner,winner);
      assert.equal(gate(winner).phase,2);
      assert.ok(attempts[loser?1:0]<0||gate(loser)?.phase<0,'second traveller cannot take the helm');
      assert.deepEqual(position(view(loser)),origins[loser?1:0]);
      assert.ok(!view(loser).ship);
      assert.equal(active().length,1);
      assert.ok(game._u7_fp_vehicle_gate(loser,loaded.id)<0,'stale parked marker');
    }
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    game._u7_fp_coop(1);
    if(mode==='split'){
      assert.equal(game._u7_fp_use(view(0).objects.find(o=>o.npc===1).id),1);
      await until(()=>view(0).companions.length===8&&!view(0).locked,'full party');
      await join(1);
      for(const n of [4,7,8]){
        const id=view(0).objects.find(o=>o.npc===n).id;
        assert.equal(await command(0,37,id,1,player(1)),1,'give NPC '+n+' to the guest');
      }
      const ship=view(0).vehicles.find(v=>v.kind==='ship'&&v.quality===44);
      assert.equal(game._u7_fp_vehicle_gate(1,ship.id),1);
      await until(()=>gate(1)?.phase===2,'guest and companions board the ship');
      await setup(587,624);
      const carpet=await take(0,'carpet',840);
      function checkParty(slot,expected){
        const {companions,objects}=view(slot);
        const riders=objects.filter(o=>o.npc>0&&o.party&&o.aboard);
        assert.deepEqual(riders.map(p=>p.npc).sort(),expected);
        assert.deepEqual(riders.map(p=>p.id).sort(),companions.slice(1).map(p=>p.id).sort());
      }
      checkParty(0,[1,3,5,9]);
      checkParty(1,[4,7,8]);
      await until(()=>{
        drive(1,2);host(1,0);
        return vehicle('ship').x>=ship.x+8&&vehicle('carpet').x>=carpet.x+8;
      },'both crews travelling');
      host();drive(1);
      checkParty(0,[1,3,5,9]);
      checkParty(1,[4,7,8]);
      return;
    }
    await join(3);
    const home=position(view(3));
    if(mode==='recovery')assert.deepEqual(view(0).vehicles??[],[],'no deeds or known carpet yet');
    assert.equal(game._u7_fp_use(view(0).objects.find(o=>o.npc===1).id),1);
    await until(()=>game._u7_fp_party_has(797,-1,28)&&(carts||view(0).x===1047)&&!view(0).locked,'receive deeds');
    for(const q of [28,carts?29:44])assert.ok(game._u7_fp_party_has(797,-1,q));
    if(mode==='recovery'){
      const known=view(0).vehicles??[];
      assert.ok(known.every(v=>v.parked&&!v.crew.length&&v.pilot===-1));
      assert.deepEqual(known.map(v=>[v.kind,v.quality,v.x,v.y]).sort(),[
        ['cart',28,1047,2071],['ship',44,2189,1305]
      ],'deeds reveal both vehicles without revealing the untouched carpet');
    }
    await join(1);
    if(carts){
      // The guest keeps Brikabrak's title while the host drives that
      // cart in another town. A dropped title grants nobody access.
      const deed=read('pack',0).items.flatMap(o=>[o,...(o.contents??[])])
        .find(o=>o.shape===797&&o.quality===29);
      const marker=quality=>view(0).vehicles?.find(v=>v.parked&&v.quality===quality);
      assert.equal(game._u7_fp_item(8,deed.id,player(1)),1);
      await until(()=>view(0).transfer!==0,'give title to guest');
      assert.equal(view(0).transfer,1);
      assert.equal(game._u7_fp_party_count(797,-1,29),1,'a deed in a guest pack remains shared');
      const previous=marker(29).id;
      assert.equal(await command(1,6,deed.id,0),1,'drop title');
      assert.equal(marker(29),undefined);
      assert.ok(game._u7_fp_vehicle_gate(0,previous)<0,'stale marker without a title');
      assert.equal(await command(1,21,deed.id),1,'pick title back up');
      assert.ok(read('guest_pack',1).items.some(o=>o.id===deed.id));
      assert.equal(game._u7_fp_vehicle_gate(1,marker(28).id),1);
      assert.equal(game._u7_fp_vehicle_gate(0,marker(29).id),1);
      await until(()=>gate(0)?.phase!==1&&gate(1)?.phase!==1,'use each other’s title to board');
      assert.equal(gate(0).phase,2);
      assert.equal(gate(1).phase,2);
      const second=vehicle('cart',29),first=vehicle('cart',28);
      assert.equal(second.pilot,0);
      assert.equal(first.pilot,1);
      assert.notEqual(first.id,second.id);
      assert.equal(game._u7_fp_travel_to(3,0,player(0)),1);
      await until(()=>gate(3)?.phase!==1,'ride with the host');
      assert.equal(gate(3).phase,2);
      assert.equal(await command(3,LeaveDeck,second.id),1,'passenger steps onto land');
      assert.ok(!view(3).ship);
      assert.equal(await command(3,Board,second.id),1,'board from nearby');
      assert.ok(await command(1,GiveHelm,first.id,3,player(3))<0,'passenger is on the other cart');
      assert.equal(view(3).ship.id,second.id);
      await until(()=>{
        drive(1,0);
        host(0,1);
        return vehicle('cart',28).y<first.y&&vehicle('cart',29).y>second.y;
      },'two carts travelling in opposite directions');
      stop();
      assert.equal(await command(0,Park,second.id),1);
      assert.ok(!view(0).ship&&!view(3).ship);
      assert.equal(view(1).ship.id,first.id);
      return;
    }
    await setup(594,2188);
    await join(2);
    await setup(587,624);
    const cart=await take(1,'cart',796,28);
    const ship=await take(2,'ship',251,44);
    const carpet=await take(0,'carpet',840);
    assert.ok(carpet.z>0);
    assert.ok(view(0).z>carpet.z,'pilot rises with the carpet');
    assert.equal(active().length,3);
    assert.deepEqual(position(view(3)),home);
    if(mode==='recovery')return await recovery(cart,ship,carpet);
    assert.ok(await command(3,Board,cart.id)<0,'cannot board from another town on foot');

    // Move all three at the same time. The ship slides away from the pier.
    await until(()=>{
      host(1,0);
      drive(1,0);
      drive(2,2);
      const vehicles=active();
      const moved=kind=>vehicles.find(v=>v.kind===kind);
      return moved('ship').x>ship.x&&moved('cart').y<cart.y&&moved('carpet').x>carpet.x;
    },'three independent vehicles');
    stop();
    checkCrew('ship',2,2);
    checkCrew('cart',1,1);
    const parked=[position(vehicle('ship')),position(vehicle('cart'))];
    const before=vehicle('carpet').x;
    assert.equal(game._u7_fp_travel_to(3,0,player(0)),1);
    assert.equal(gate(3).phase,1);
    host(1,0);
    await until(()=>gate(3)?.phase!==1,'gate to a moving carpet');
    host();
    assert.equal(gate(3).phase,2);
    assert.ok(vehicle('carpet').x>before);
    checkCrew('carpet',0,0,3);
    assert.ok(view(3).z>=vehicle('carpet').z);
    assert.ok(await command(3,LeaveDeck,carpet.id)<0,'do not step off in mid-air');
    assert.ok(await command(3,Park,carpet.id)<0,'only pilot may land');
    assert.equal(await command(3,RequestHelm,carpet.id),1);
    assert.equal(vehicle('carpet').request,3);
    assert.ok(await command(0,GiveHelm,carpet.id,3,player(2))<0,'reject stale actor');
    assert.equal(await command(0,GiveHelm,carpet.id,3,player(3)),1);
    checkCrew('carpet',3,0,3);
    assert.equal(vehicle('carpet').request,undefined);
    const start=vehicle('carpet').x;
    host(1,0);
    await until(()=>{drive(3,6);return vehicle('carpet').x<start;},'new pilot steering west');
    stop();
    assert.deepEqual([position(vehicle('ship')),position(vehicle('cart'))],parked);
    assert.equal(await command(3,GiveHelm,carpet.id,0,player(0)),1);
    checkCrew('carpet',0,0,3);
    assert.equal(await command(1,Park,cart.id),1);
    assert.ok(!view(1).ship&&!vehicle('cart'));
    assert.equal(game._u7_fp_travel_to(1,2,player(2)),1);
    await until(()=>gate(1)?.phase!==1,'guest boards guest’s ship');
    assert.equal(gate(1).phase,2);
    checkCrew('ship',2,1,2);
    game._u7_fp_guest(2,0,-1,0,0,0);
    await until(()=>vehicle('ship')?.pilot===1,'passenger takes over after a disconnect');
    checkCrew('ship',1,1);

    // Return to the original clearing. The host can then join the guest
    // at sea while the remaining passenger takes the carpet back up.
    await until(()=>{
      const delta=carpet.x-vehicle('carpet').x;
      host(Math.sign(delta),0);
      return delta===0;
    },'return to the launch site');
    assert.equal(await command(0,Park,carpet.id),1);
    assert.ok(!vehicle('carpet')&&!view(3).ship);
    assert.equal(game._u7_fp_travel_to(0,1,player(1)),1);
    await until(()=>gate(0)?.phase!==1,'host boards a guest ship');
    assert.equal(gate(0).phase,2);
    checkCrew('ship',1,0,1);
    const flight=await take(3,'carpet',840);
    await until(()=>{drive(3,2);return vehicle('carpet').x>=flight.x+4;},'guest flight');
    drive(3);
    const rider=position(view(3)),deck=position(view(0)),air=position(vehicle('carpet'));
    await saves.request(1,false,'Aboard the Golden Ankh',{});
    checkCrew('ship',1,0,1);
    checkCrew('carpet',3,3);
    assert.deepEqual(position(view(3)),rider,'saving restores a live guest’s flight');
    assert.deepEqual(position(vehicle('carpet')),air);
    await saves.request(1,true,'',{});
    game._u7_fp_coop(1);
    await until(()=>vehicle('ship')?.pilot===0&&!view(0).locked,'resuming the host’s voyage');
    assert.deepEqual(position(view(0)),deck);
    assert.equal(active().length,1,'only the host’s ship resumes');
    const landed=view(0).vehicles.find(v=>v.parked&&v.kind==='carpet');
    assert.ok(landed&&!landed.crew.length,'parked guest carpet remains discoverable');
    assert.deepEqual(position(landed),[flight.x,flight.y,0],'marker returns to the launch clearing');
    assert.equal(await command(0,Park,vehicle('ship').id),1);
    assert.ok(!view(0).ship);
    await setup(587,624);
    const panels=sceneSnapshot(game).objects.filter(o=>o.shape===840);
    assert.ok(panels.length&&panels.every(o=>o.z===0),'unattended carpet parked near takeoff');
  }finally{await game.close();}
}

if(process.argv[2]==='--vehicles'){
  try{await session(process.argv[3],process.argv[4]);}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  for(const [mode,description] of [
    ['split','three companions sail with a guest while four fly with the host'],
    ['fleet','three independent vehicles, moongate boarding, helm transfers and host save'],
    ['recovery','vacant ships, carts and carpets can be recovered by gate, even after a save'],
    ['carts','two carts in use at once with shared titles, local boarding and disembarkation']
  ])test(description,t=>{
    const dir=mkdtempSync(join(tmpdir(),'britannia-vehicles-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--vehicles',dir,mode],{windowsHide:true,timeout:90000});
  });
}
