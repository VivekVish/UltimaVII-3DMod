import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';
import {spellNeedsTarget,spellStatus,castShortcut,markSpell,recallSpell} from '../dist/first-person/spells.js';
import {carriedStones,openStoneDialog} from '../dist/first-person/virtue-stones.js';

// Set up a new, isolated Trinsic game. Only Iolo's double-click changes.
// Use the installed Mark/Recall scripts and normal inventory and save paths.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  const learn=id=>[0x21,0,0,0x14,...push(id),0x39,0x52,0,3];
  const give=(shape,frame,count)=>[0x14,...push(frame),...push(-359),...push(shape),...push(count),0x39,0x2c,0,5];
  const boost=(prop,amount)=>[...push(amount),...push(prop),...push(-356),0x39,0x21,0,3];
  const stone=x=>[...push(330),0x39,0x24,0,1,0x14,...push(2215),...push(x),0x1e,3,0,0x39,0x26,0,1];
  const commands=[...boost(8,10000),...boost(6,15),...boost(5,10),
    ...push(761),0x38,0x24,0,1,0x12,0,0,...learn(markSpell),...learn(recallSpell),...push(-356),0x39,0x36,0,1,
    ...give(842,0,4),...give(842,1,4),...give(842,3,4),...give(877,0,1),...stone(1078),...stone(1080)];
  const body=[0x48,0x13,0x22,0x05,commands.length&255,commands.length>>8,...commands,0x25];
  const size=8+body.length;
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
}

export async function checkStones(game,saves){
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const supplies=()=>JSON.parse(game.ccall('u7_fp_supplies','string',[],[]));
  const stones=spell=>carriedStones(supplies(),spell);
  const status=spell=>spellStatus(game,spell);
  const objects=()=>sceneSnapshot(game).objects;
  const plate=document.createElement('canvas'),atlas={plate:()=>plate};
  let aiming=false,casts=[];
  game.fpAimSpell=spellNeedsTarget;
  game.fpWaiting=(active,conversation,x,y,w,h,selecting)=>{aiming=active&&selecting;};
  game.fpCast=id=>casts.push(id);
  async function until(condition,message){
    const end=Date.now()+10000;
    while(!condition()){
      assert.ok(Date.now()<end,message);
      await delay(25);
    }
  }
  async function choose(spell,cancel=false){
    assert.equal(castShortcut(game,world(),spell),undefined);
    await until(()=>aiming,'targeting did not start');
    game._u7_web_pause(1);
    const eligible=stones(spell);
    const picker=openStoneDialog({stones:eligible,spell,atlas,
      select:id=>game._u7_fp_target(id,0,0),
      onClose(confirmed){
        if(!confirmed)game._u7_fp_cancel_target();
        game._u7_web_pause(0);
      }
    });
    assert.equal(game._u7_fp_target(0,1,0),0,'reject ground');
    const rune=supplies().flatMap(item=>item.contents??[item]).find(item=>item.shape===877);
    assert.equal(game._u7_fp_target(rune.id,0,0),0,'reject a rune');
    if(spell===recallSpell){
      const blank=stones(markSpell).find(item=>!item.destination);
      assert.equal(game._u7_fp_target(blank.id,0,0),0,'reject an unmarked stone');
    }
    const dialog=document.querySelector('.stone-dialog');
    assert.equal(dialog.querySelectorAll('.stone-row').length,eligible.length);
    dialog.querySelector(cancel?'[data-action=cancel]':'[data-action=cast]').click();
    assert.ok(!picker.open);
    await until(()=>!aiming&&!world().locked,'targeting did not finish');
  }
  game.play();
  await until(()=>world().ready&&!world().locked,'Trinsic did not load');
  assert.equal(game._u7_fp_use(objects().find(o=>o.npc===1).id),1);
  await until(()=>status(markSpell).learned&&!world().locked,'book missing');
  const start=world();
  assert.match(castShortcut(game,start,markSpell),/Royal Museum/);
  assert.match(castShortcut(game,start,recallSpell),/marked Virtue Stone/);
  assert.equal(game._u7_fp_cast_favorite(markSpell),0);
  assert.equal(game._u7_fp_cast_favorite(recallSpell),0);
  for(let count=1;count<=2;count++){
    const stone=objects().find(o=>o.shape===330);
    assert.equal(game._u7_fp_take(stone.id),1);
    await until(()=>stones(markSpell).length===count&&!world().locked,'stone not picked up');
  }
  assert.equal(stones(recallSpell).length,0);
  assert.equal(game._u7_fp_cast_favorite(recallSpell),0);
  const before=status(markSpell);
  await choose(markSpell,true);
  assert.deepEqual(status(markSpell),before);
  assert.deepEqual(casts,[]);
  await choose(markSpell);
  await until(()=>stones(recallSpell).length===1,'Mark did not bind the stone');
  const target={x:start.x,y:start.y,z:start.z,map:start.map};
  assert.deepEqual(stones(recallSpell)[0].destination,target);
  assert.equal(status(markSpell).mana,before.mana-before.cost);
  await until(()=>{
    game._u7_fp_move(-1,0,0,0);
    return world().x<start.x-1;
  },'Avatar did not move away');
  game._u7_fp_move(0,0,0,0);
  await saves.request(1,false,'Stone test',{});
  await saves.request(1,true,'',{});
  await until(()=>world().ready&&!world().locked,'reload failed');
  assert.deepEqual(stones(recallSpell)[0].destination,target);
  const marked=status(recallSpell);
  await choose(recallSpell,true);
  assert.deepEqual(status(recallSpell),marked);
  assert.ok(world().x<start.x-1);
  await choose(recallSpell);
  await until(()=>world().x===target.x&&world().y===target.y,'Recall did not teleport the party');
  assert.deepEqual(casts,[markSpell,recallSpell]);
  assert.deepEqual(status(recallSpell).reagents,[2,2,0,2,0,0,0,0]);
}
