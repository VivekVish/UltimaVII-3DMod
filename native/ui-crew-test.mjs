import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createHud} from './hud.mjs';
import {crewPanel} from '../dist/first-person/crew.js';

const players=['Avatar','Rowan','<b>A friend</b>','R'.repeat(24)].map((name,slot)=>({name,slot,id:80+slot}));
const ship={id:20,kind:'ship',x:2188,y:1306,z:0,map:0,pilot:1,crew:[players[0],players[1]]};
const cart={id:21,kind:'cart',x:950,y:1780,z:0,map:0,pilot:2,crew:[players[2]]};
const carpet={id:22,kind:'carpet',x:1076,y:2214,z:10,map:0,pilot:3,crew:[players[3]]};

async function setup(t){
  const saveDir=mkdtempSync(join(tmpdir(),'britannia-crew-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  await w.titleArt;
  document.getElementById('title').hidden=true;
  const hud=createHud(),events=[];
  const find=s=>document.querySelector('#crew '+s);
  const button=verb=>find('[data-action='+verb+']');
  const rows=()=>[...document.querySelectorAll('#crew [role=group] button')];
  function draw(){w.invalidateOverlay();hud.draw();}
  function open(slot,vehicles){
    const panel=crewPanel({vehicles,slot,finish:()=>events.push('close'),action:(...args)=>events.push(args)});
    document.getElementById('crew').addEventListener('keydown',panel.keydown);
    draw();
    return next=>{panel.update(next);draw();};
  }
  function click(el){
    assert.ok(hud.reachable(el),el?.textContent);
    const {x,y,width,height}=el.nativeRect;
    for(const type of ['mousedown','mouseup'])hud.event({type,button:0,x:x+width/2,y:y+height/2});
    draw();
  }
  function key(code){
    for(const type of ['keydown','keyup'])hud.event({type,code,key:code});
    draw();
  }
  function check(){
    for(const [width,height] of [[640,360],[320,480],[920,540],[3840,2160],[1280,720]]){
      hud.event({type:'resize',width,height});
      draw();
      const box=document.getElementById('crew').nativeRect;
      assert.ok(box.left>0&&box.top>0&&box.right<innerWidth&&box.bottom<innerHeight);
      for(const e of document.querySelectorAll('#crew button')){
        assert.ok(hud.reachable(e),e.textContent+' at '+width+'x'+height);
        const r=e.nativeRect;
        assert.ok(r.left>=box.left&&r.right<=box.right&&r.top>=box.top&&r.bottom<=box.bottom);
      }
    }
  }
  return {events,find,button,rows,open,click,key,check};
}

test('the crew panel can open before a launch and lists each traveller under the correct vehicle',async t=>{
  const {events,find,button,rows,open,click,key,check}=await setup(t);
  const update=open(0,[]);
  assert.match(find('p').textContent,/mast/);
  check();
  update([ship,cart,carpet]);
  assert.equal(rows().length,4);
  assert.match(rows()[0].textContent,/Rowan.*Pilot/);
  assert.match(rows()[1].textContent,/You · Avatar.*Passenger/);
  assert.equal(rows()[2].querySelector('b').textContent,players[2].name);
  check();
  click(rows()[2]);
  assert.ok(!button('gate')&&!button('board'),'riders must disembark before switching');
  key('F6');
  assert.deepEqual(events,['close']);
  open(0,[cart]);
  click(button('board'));
  assert.deepEqual(events.at(-1),['board',cart,players[2]]);
});

test('the moongate follows the chosen passenger on a moving ship and ignores replacement seats',async t=>{
  const {events,button,rows,open,click,key,check}=await setup(t);
  const second={...cart,kind:'ship'};
  const update=open(3,[second,ship]);
  assert.match(rows()[0].textContent,/Ship 1/);
  assert.match(rows()[2].textContent,/Ship 2/);
  check();
  key('ArrowDown');
  assert.equal(rows()[1].getAttribute('aria-pressed'),'true');
  const gate=button('gate'),moved={...ship,x:1063,y:2225};
  update([moved,second]);
  assert.equal(button('gate'),gate);
  click(gate);
  assert.deepEqual(events,['close',['gate',moved,players[0]]]);
  const next=open(3,[ship,second]);
  const old=button('gate');
  const replacement={...players[1],id:200};
  next([{...ship,crew:[replacement]},second]);
  old.click();
  assert.equal(events.length,2);
  assert.ok(!button('gate')&&!button('board'));
  click(rows()[0]);
  click(button('gate'));
  assert.deepEqual(events.at(-1)[2],replacement);
});

test('passengers can ask for control, pilots can hand over to the host or another guest',async t=>{
  const {events,button,rows,open,click,key,check}=await setup(t);
  open(0,[ship]);
  click(button('request'));
  assert.deepEqual(events.at(-1),['request',ship]);
  const waiting={...ship,request:0};
  open(0,[waiting]);
  assert.equal(button('request').textContent,'Withdraw');
  click(button('request'));
  assert.deepEqual(events.at(-1),['request',waiting]);
  const update=open(0,[waiting]);
  assert.ok(!button('gate')&&!button('board'));
  assert.match(rows()[1].textContent,/Wants control/);
  update([{...waiting,pilot:0,request:-1}]);
  assert.ok(!button('leave')&&!button('request'));
  key('ArrowDown');
  assert.equal(rows()[1].getAttribute('aria-pressed'),'true');
  check();
  click(button('give'));
  assert.deepEqual(events.at(-1).slice(2),[players[1]]);
  open(1,[waiting]);
  assert.equal(rows()[1].getAttribute('aria-pressed'),'true');
  key('Enter');
  assert.equal(document.activeElement,button('give'));
  key('Enter');
  assert.deepEqual(events.at(-1),['give',waiting,players[0]]);
});

test('a second passenger waits until the first withdraws and can never board twice',async t=>{
  const {events,find,button,rows,open,click}=await setup(t);
  const full={...ship,crew:[...ship.crew,players[2],players[3]]};
  const update=open(2,[{...full,request:0}]);
  for(const row of rows()){
    click(row);
    assert.ok(!button('request')&&!button('gate')&&!button('board')&&!button('give'));
    assert.match(find('p').textContent,/Another passenger/);
  }
  update([full]);
  assert.equal(button('request').textContent,'Ask to pilot');
  click(button('request'));
  assert.deepEqual(events,['close',['request',full]]);
});

test('a flying carpet can be reached by gate and passengers can disembark after landing',async t=>{
  const {events,button,open,click}=await setup(t);
  open(0,[carpet]);
  assert.ok(!button('board'));
  click(button('gate'));
  assert.deepEqual(events.at(-1),['gate',carpet,players[3]]);
  const ride={...carpet,crew:[...carpet.crew,players[0]]};
  const update=open(0,[ride]);
  assert.ok(button('request')&&!button('leave'));
  update([{...ride,z:0}]);
  click(button('leave'));
  assert.equal(events.at(-1)[0],'leave');
  for(const [v,label] of [[carpet,'Land carpet'],[ship,'Furl sails'],[cart,'Stop cart']]){
    open(v.pilot,[v]);
    assert.equal(button('stop').textContent,label);
    click(button('stop'));
    assert.deepEqual(events.at(-1),['stop',v]);
  }
});
