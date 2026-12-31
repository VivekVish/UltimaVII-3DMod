import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';
import {readObjectUses} from '../dist/first-person/object-use.js';

registerModules(resolve(import.meta.dirname,'../dist'));
const {interactionVerb}=await import('../dist/first-person/interaction.js');

// Synthetic function records. The index must skip the payload, including
// numbers that happen to look like another shape ID.
const records=(...ids)=>Uint8Array.from(ids.flatMap(id=>[id&255,id>>8,4,0,0,0,12,2]));
const state={objects:[],outfit:[]};

test('Only direct activation gets generic Use, independently of pickup and spell targeting',()=>{
  const canUse=readObjectUses(records(159,296,298,739,935,0x410,788));
  const verb=o=>interactionVerb(o,false,false,[],canUse(o,state));
  for(const shape of [524,718,831,296,298,935,0x410]){
    assert.equal(verb({shape,frame:0,name:'Prop',movable:true}),null);
  }
  assert.equal(verb({shape:159}),'Use');
  assert.equal(verb({shape:788}),'Use');
  assert.equal(verb({shape:788,usable:false}),null);
  assert.equal(verb({shape:739,frame:0}),'Inspect');
  assert.equal(verb({shape:641}),'Take');
  assert.equal(verb({shape:642}),'Read');
  assert.equal(verb({shape:414,body:true}),'Search');
  assert.equal(verb({shape:800,container:true}),'Open');
  assert.equal(verb({shape:270,frame:1,door:true}),'Close');
  assert.equal(verb({shape:465,actor:true}),'Talk to');
  assert.equal(interactionVerb({shape:718},true),'Attack');
});

test('The Trinsic discovery keeps its prompt without enabling other scene props',()=>{
  const body={shape:867,frame:0,x:1072,y:2199,z:0};
  assert.equal(interactionVerb(body,false),'Use');
  assert.equal(interactionVerb({...body,x:1071},false),null);
  assert.equal(interactionVerb({...body,frame:3},false),null);
  assert.equal(interactionVerb({...body,z:5},false),null);
  assert.equal(interactionVerb({...body,x:1671,y:486,frame:1},false),'Inspect');
});

test('Shared shapes respect the actual frame, equipment and supplies',()=>{
  const flags=new Set(),supplies=[];
  const use=readObjectUses(records(470,583,658,675,719,754,810,839,842,848,863,873,991),
    id=>flags.has(id),()=>supplies);
  for(const [shape,active,inert] of [[675,11,5],[842,4,3],[658,2,0],[810,1,6],[848,3,0],[863,13,5]]){
    assert.equal(use({shape,frame:inert},state),false);
    assert.equal(use({shape,frame:active|32},state),true);
  }
  for(const shape of [583,873]){
    assert.equal(use({shape,frame:0},state),true);
    assert.equal(use({shape,frame:0},state,{carried:true}),false);
  }
  const glass={shape:839,frame:1};
  assert.equal(use(glass,state),false);
  flags.add(4);
  assert.equal(use(glass,state),true);
  const formula={shape:754,frame:5};
  assert.equal(use(formula,state),false);
  flags.add(0x1af);
  assert.equal(use(formula,state),true);
  assert.equal(use({shape:754,frame:0},state),false);
  assert.equal(use({shape:719},state),false);
  supplies.push({shape:810,frame:1});
  assert.equal(use({shape:719},state),true);
  assert.equal(use({shape:470},state),false);
  supplies[0].frame=32; // reflected empty bucket
  assert.equal(use({shape:470},state),true);
  assert.equal(use({shape:719},state),true);
  const anvil={shape:991,x:1,y:2,z:0};
  const smith={outfit:[0,0,0,623],objects:[]};
  assert.equal(use(anvil,smith),false);
  smith.objects.push({shape:668,x:1,y:2,z:1,frame:12|32});
  assert.equal(use(anvil,smith),true);
});

test('An item can become usable as the surroundings or its owner change',()=>{
  const use=readObjectUses(records(623,704,742,763));
  const hammer={shape:623},keg={shape:704};
  assert.equal(use(hammer,state),false);
  assert.equal(use(hammer,{outfit:[0,0,0,623]}),true);
  assert.equal(use(keg,state),true);
  assert.equal(use(keg,state,{carried:true}),false);
  assert.equal(use(keg,state,{carried:true,nested:true}),true);
  assert.equal(use({shape:742},state),false);
  assert.equal(use({shape:742},{objects:[{actor:true,npc:2,hp:5}]}),true);
  assert.equal(use({shape:763},{hour:3}),true);
  assert.equal(use({shape:763},{hour:4}),false);
});
