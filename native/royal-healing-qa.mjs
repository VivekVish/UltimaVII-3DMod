import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from './engine-profile.mjs';
import {friend,stand} from './child-defense-qa.mjs';
import {sceneSnapshot} from '../dist/first-person/scene-snapshot.js';

// Only replace Iolo's double-click in this profile. Leave Shamino in
// Trinsic, then meet the king in Paws carrying Dupre's body.
function prepare(fs){
  const cfg=root+'/exult.cfg',patch='/blackgate/patch/usecode';
  fs.writeFile(cfg,fs.readFile(cfg,{encoding:'utf8'}).replace('<gameplay>','<gameplay><skip_intro>yes</skip_intro>'));
  const push=n=>[0x1f,n&255,n>>8&255];
  const hurt=npc=>[...push(-5),...push(3),...push(-npc),0x39,0x21,0,3,...push(8),...push(-npc),0x39,0x89,0,2];
  const fallen=(npc,x,y)=>[...stand(npc,x,y),...friend(npc),...push(-npc),0x39,0x49,0,1];
  // A sextant on Shamino must return with him from the distant body.
  const sextant=[0x14,0x14,...push(-359),...push(650),0x13,...push(-3),0x39,0xb8,0,6];
  const travel=[0x14,...push(1766),...push(947),0x1e,3,0,...push(-357),0x39,0x3e,0,2];
  // Pick up the only nearby dead companion before asking for healing.
  const carry=[...push(-356),0x38,0x93,0,1,0x39,0x25,0,1,...push(-356),0x39,0x36,0,1];
  const setup=[...friend(1),...sextant,...fallen(3,1080,2215),...travel,
    ...stand(23,948,1766),...fallen(4,946,1767),...carry,...hurt(1),...hurt(356)];
  const body=[0x48,0x13,0x22,0x05,setup.length&255,setup.length>>8,...setup,0x25];
  const size=8+body.length;
  fs.writeFile(patch,new Uint8Array([...fs.readFile(patch),1,4,size&255,size>>8,0,0,1,0,0,0,0,0,...body]));
}

export async function checkRoyalHealing(game,saves){
  prepare(game.FS);
  const world=()=>JSON.parse(game.ccall('u7_fp_state','string',['number'],[0]));
  const talk=npc=>assert.equal(game._u7_fp_use(sceneSnapshot(game).objects.find(o=>o.npc===npc).id),1);
  let waiting=false;
  game.fpWaiting=(active,conversation)=>{waiting=active&&conversation;};
  game.play();
  while(!world().ready||world().locked)await delay(20);
  talk(1);
  while(!world().companions[0].poisoned||world().locked)await delay(20);
  await saves.request(1,false,'Before healing',{});
  await saves.request(1,true,'',{});
  const survivors=world().companions;
  assert.equal(survivors.length,2);
  assert.ok(survivors.every(p=>p.poisoned&&p.hp<p.maxHp));
  assert.equal(game._u7_fp_party_count(650,-1,-1),0);
  assert.equal(game._u7_fp_party_count(414,-1,-1),1);

  async function visit(...topics){
    let finished=false;
    game.fpConversationEnded=()=>{finished=true;};
    talk(23);
    while(!finished||world().locked){
      await delay(15);
      if(!waiting)continue;
      waiting=false;
      const answers=game.fpAnswers;
      if(!answers.length){game._u7_fp_key(32,0);continue;}
      const topic=topics.shift(),index=answers.indexOf(topic);
      assert.ok(index>=0,'Missing '+topic+' in '+answers.join(', '));
      game._u7_fp_key('123456789abcdefghijklmnopqrstuvwxyz'.charCodeAt(index),0);
    }
    assert.equal(topics.length,0);
  }
  function checkParty(){
    const party=world().companions;
    assert.deepEqual(party.map(p=>p.name).sort(),['Avatar','Dupre','Iolo','Shamino']);
    for(const p of party)assert.ok(p.near&&p.hp===p.maxHp&&!p.poisoned,p.name);
    assert.equal(game._u7_fp_party_count(650,-1,-1),1);
    assert.equal(game._u7_fp_party_count(414,-1,-1),0);
  }
  await visit('job','homeland','aid','heal','bye');
  checkParty();
  await saves.request(2,false,'After healing',{});
  await saves.request(2,true,'',{});
  checkParty();
  await visit('heal','bye');
  checkParty();
}
