import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setupDom} from './dom.mjs';
import {createJournal} from '../dist/first-person/journal.js';
import {quests,guideToContact} from '../dist/first-person/journal-quests.js';
import {activeStep} from '../dist/first-person/chronicle.js';

test('both Alagner leads redirect a saved pin until the party learns Seance',async t=>{
  const saveDir=mkdtempSync(join(tmpdir(),'alagner-'));
  const w=setupDom({dist:resolve(import.meta.dirname,'../dist'),saveDir,width:1280,height:720});
  t.after(async()=>{await w.happyDOM.close();rmSync(saveDir,{recursive:true,force:true});});
  globalThis.requestAnimationFrame=w.requestAnimationFrame.bind(w);
  const flags=new Set([0x133,0x17c]);
  const spell={book:1,learned:0,ready:0,mana:0,cost:4,mask:0,level:5};
  const engine={
    _u7_fp_flag:id=>flags.has(id),_u7_fp_guide:()=>-1,_u7_fp_party_has:()=>false,
    ccall(name,type,types,args){
      assert.equal(name,'u7_fp_spell_status');
      assert.deepEqual(args,[38]);
      return JSON.stringify(spell);
    }
  };
  let destination;
  const journal=createJournal(engine,{clean:s=>s,paper(){},finish(){}});
  journal.connect({pin(p){destination=p;},get destination(){return destination;}});
  const point={name:'The Tortured One',x:298,y:1479};
  const talks=[{x:2228,y:1894,map:0,lines:[{face:246,speaker:'Alagner',text:'Seek him out in Skara Brae.'}]}];
  for(const track of ['wisps','alagner']){
    spell.learned=0;
    journal.reset();
    engine.fpReadChronicle(Buffer.from(JSON.stringify({version:1,track,point,talks})).toString('base64'));
    journal.open({sextant:1});
    assert.equal(document.querySelector('.journal-row[aria-pressed=true]').dataset.entry,track);
    assert.match(document.querySelector('.journal-step.current').textContent,/Buy Seance from Rudyom in Cove/);
    assert.equal(journal.contact,74);
    assert.equal(destination.name,'Rudyom’s workshop');
    assert.equal(journal.inquiry(74,['job','spells','bye']).topic,'spells');
    document.querySelector('#journal [data-cmd=back]').click();
    spell.learned=1; // Still unable to cast.
    journal.update(performance.now(),{},true);
    assert.equal(journal.tracking,track);
    assert.equal(journal.contact,247);
    assert.deepEqual(destination,point);
  }
});

test('a missing book leads to the castle first, and later Skara progress takes priority',()=>{
  const flags=new Set([0x17c]);
  const pack={has:()=>false,seance:{book:0,learned:0}};
  const quest=()=>quests(flags,false,[],pack).find(q=>q.id==='alagner');
  assert.equal(activeStep(quest()).contact[0],23);
  pack.royalGift=true;
  const visit=quest();
  guideToContact(visit,()=>-1,{x:900,y:1170,z:0,map:0},'alagner');
  assert.equal(activeStep(visit).point.name,'King’s study');
  pack.seance.book=1;
  assert.equal(activeStep(quest()).contact[0],74);
  pack.seance.learned=1;
  assert.equal(activeStep(quest()).witness,247);
  pack.seance.learned=0;
  flags.add(0x1b3);
  assert.equal(activeStep(quest()).witness,247); // No directions heard.
  flags.delete(0x1b3);
  flags.add(0x1bc);
  assert.equal(activeStep(quest()).contact[0],143);
  flags.add(0x196);
  assert.ok(quest().complete);
});
