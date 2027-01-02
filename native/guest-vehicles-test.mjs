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

function prepare(fs,carts){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,(n>>8)&255];
  const deed=q=>[0x14,0x13,...push(q),...push(797),0x13,0x39,0x2c,0,5];
  const move=(x,y,z)=>[...push(z),...push(y),...push(x),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  function use(id,commands){
    const body=[0x48,0x13,0x22,0x05,commands.length,0,...commands,0x25];
    fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),id&255,id>>8,8+body.length,0,0,0,1,0,0,0,0,0,...body]));
  }
  use(0x401,[...deed(28),...deed(carts?29:44),...move(1047,2072,2)]); // Iolo
  use(594,carts?move(903,1560,2):move(2188,1306,1)); // Dagger
  use(587,move(624,1049,0)); // Boots
}

async function session(saveDir,carts){
  const options={saveDir,dist:resolve(import.meta.dirname,'../dist'),gameDir:process.env.U7_TEST_GAME_DIR,
    width:1280,height:720,audio:false};
  setupDom(options);
  globalThis.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
  globalThis.cancelAnimationFrame=clearTimeout;
  const game=await loadEngine(options);
  try{
    assert.ok(installUsecodeFixes(game.FS,game.FS.readFile('/blackgate/static/usecode')));
    const saves=createSaveStore(game);
    prepare(game.FS,carts);
    const read=(name,...args)=>JSON.parse(game.ccall('u7_fp_'+name,'string',args.map(()=>'number'),args));
    const view=slot=>slot?read('guest_state',slot,0):read('state',0);
    const actor=state=>(state.hero??state.ship.captain).id;
    const player=slot=>actor(view(slot));
    const vehicle=(kind,quality)=>view(0).vehicles?.find(v=>v.kind===kind&&(!quality||v.quality===quality));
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
      const state=view(0),v=state.vehicles.find(o=>o.kind===kind);
      assert.equal(v.pilot,pilot);
      assert.deepEqual(v.crew.map(p=>p.slot),slots);
      for(const {slot,id} of v.crew){
        const live=view(slot);
        assert.equal(actor(live),id);
        assert.equal(live.ship.id,v.id);
        assert.equal(state.players.find(p=>p.slot===slot).vehicle,v.id);
      }
    }
    game.play();
    await until(()=>view(0).ready&&!view(0).locked,'Trinsic');
    game._u7_fp_coop(1);
    await join(3);
    const home=position(view(3));
    assert.equal(game._u7_fp_use(view(0).objects.find(o=>o.npc===1).id),1);
    await until(()=>view(0).x===1047&&!view(0).locked,'cart');
    for(const q of [28,carts?29:44])assert.ok(game._u7_fp_party_has(797,-1,q));
    await join(1);
    if(carts){
      await setup(594,903);
      const first=await take(1,'cart',796,28),second=await take(0,'cart',796,29);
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
    assert.equal(view(0).vehicles.length,3);
    assert.deepEqual(position(view(3)),home);
    assert.ok(await command(3,Board,cart.id)<0,'cannot board from another town on foot');

    // Move all three at the same time. The ship slides away from the pier.
    await until(()=>{
      host(1,0);
      drive(1,0);
      drive(2,2);
      const {vehicles}=view(0);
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
    assert.equal(view(0).vehicles.length,1,'only the host’s ship resumes');
    assert.equal(await command(0,Park,vehicle('ship').id),1);
    assert.ok(!view(0).ship);
    await setup(587,624);
    const panels=sceneSnapshot(game).objects.filter(o=>o.shape===840);
    assert.ok(panels.length&&panels.every(o=>o.z===0),'unattended carpet parked near takeoff');
  }finally{await game.close();}
}

if(process.argv[2]==='--vehicles'){
  try{await session(process.argv[3],process.argv[4]==='carts');}
  catch(error){console.error(error);process.exit(1);}
  process.exit(0);
}else{
  for(const [mode,description] of [
    ['fleet','three independent vehicles, moongate boarding, helm transfers and host save'],
    ['carts','two carts in use at once with local boarding and disembarkation']
  ])test(description,t=>{
    const dir=mkdtempSync(join(tmpdir(),'britannia-vehicles-'));
    t.after(()=>rmSync(dir,{recursive:true,force:true}));
    execFileSync(process.execPath,[import.meta.filename,'--vehicles',dir,mode],{windowsHide:true,timeout:90000});
  });
}
