import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nearbySpeech,hearingDistance,speechLifetime} from '../dist/first-person/nearby-speech.js';
import {multiplayerDialog} from '../dist/first-person/multiplayer-dialog.js';
import {worldHost,worldGuest} from '../dist/first-person/multiplayer.js';

const players=['Mira','Rowan','North','South'].map((name,slot)=>({name,slot,identity:'private'}));
const iolo={id:45,x:100,y:50,z:0,actor:1,npc:1,hp:12,name:'Iolo'};
const greeting={speaker:'Iolo',face:1,line:'Welcome to Britian!',portraitFrame:2,
  choices:[{text:'private'}],hint:'private',trade:'private'};
const citizen={id:46,x:102,y:50,z:0,actor:1,npc:10,hp:12};

test('map, height and eight-tile radius are measured from the current speaker',()=>{
  const listener={x:108,y:50,z:4,map:0};
  assert.equal(hearingDistance(listener,iolo),8);
  assert.equal(hearingDistance(listener,{...iolo,map:1}),Infinity);
  assert.equal(hearingDistance(listener,{...iolo,y:51}),Infinity);
  assert.equal(hearingDistance({...listener,z:5},iolo),Infinity);
  assert.equal(hearingDistance(listener,null),Infinity);
  assert.equal(hearingDistance(listener,{}),Infinity);
});

test('only live pages are audible, with one clock across pages and a brief reply overlap',()=>{
  const room=nearbySpeech();
  const owner={slot:1,id:21,actor:1,guest:1,x:101,y:50,z:0,map:0};
  const live={x:100,y:51,z:0,map:0,objects:[owner,iolo]};
  const listen=(now,overrides)=>room.listen(0,{...live,...overrides},[owner],now);
  room.roster(players);
  room.begin(1);
  const full='Welcome to Britian! Can I help thee?';
  room.spoken(1,greeting,full,100);
  const [first]=listen(110);
  assert.equal(first.age,10);
  assert.equal(first.text,'Welcome to Britain!');
  assert.equal(first.line,greeting.line);
  assert.equal(first.statement,full);
  assert.equal(first.id,iolo.id);
  assert.equal(first.portraitFrame,2);
  assert.ok(!JSON.stringify(first).includes('private'));
  assert.deepEqual(listen(115,{x:109}),[]);
  assert.equal(listen(200)[0].serial,first.serial);
  assert.equal(listen(200)[0].age,100);
  room.spoken(1,{...greeting,line:'Can I help thee?'},full,500);
  const [second]=listen(550);
  assert.notEqual(second.serial,first.serial);
  assert.equal(second.statementId,first.statementId);
  assert.equal(second.statementAge,450);
  assert.equal(second.age,50);
  assert.deepEqual(listen(500+speechLifetime(second)),[]);
  room.accepted(1,' @^job@*',30000);
  room.begin(1);
  room.spoken(1,greeting,full,30000);
  const [answer,next]=listen(31000);
  assert.equal(answer.text,'Job');
  assert.equal(answer.id,owner.id);
  assert.equal(answer.speaker,'Rowan');
  assert.equal(answer.reply,true);
  assert.equal(next.reply,false);
  assert.notEqual(next.statementId,first.statementId);
  assert.deepEqual(listen(31000,{x:109,y:50}),[answer]);
  assert.equal(listen(32000).length,1);
  room.done(1);
  assert.deepEqual(listen(32001),[]);
  room.accepted(1,'Bye',33000);
  room.done(1);
  assert.equal(listen(33100)[0].text,'Bye');
  assert.deepEqual(listen(35000),[]);
});

test('captions omit stage directions without changing voice keys across page boundaries',()=>{
  const room=nearbySpeech();
  const owner={slot:1,id:21,actor:1,guest:1,x:101,y:50,z:0,map:0};
  const live={x:100,y:51,z:0,map:0,objects:[owner,iolo]};
  room.roster(players);
  function captions(...pages){
    room.begin(1);
    const statement=pages.join(' ');
    return pages.map(line=>{
      room.spoken(1,{...greeting,line},statement,500);
      const [row]=room.listen(0,live,[owner],550);
      assert.equal(row.line,line);
      assert.equal(row.statement,statement);
      return row.text;
    });
  }
  assert.deepEqual(captions('"Yes, my friend?" Iolo asks.'),['Yes, my friend?']);
  assert.deepEqual(captions('Iolo grins. “Yes,” he says, “I know.”'),['Yes, I know.']);
  assert.deepEqual(captions('He waves. "Welcome','to the city','of Britain!" He smiles.','He nods.','"Welcome!"'),
    ['Welcome','to the city','of Britain!','','Welcome!']);
  assert.deepEqual(captions('"Iolo','looks','happy." Iolo','looks','happy.'),['Iolo','looks','happy.','','']);
  assert.deepEqual(captions('my friend?" Iolo asks.'),['my friend?']);
  assert.deepEqual(captions('Iolo says, "Well met'),['Well met']);
  assert.deepEqual(captions('Thou art most welcome.'),['Thou art most welcome.']);
});

function campaign(){
  const actors=players.map(({slot})=>({id:20+slot,actor:1,guest:slot,host:!slot,
    x:100+slot,y:51,z:0,map:0,hp:15}));
  const locations=actors.map(({id,x,y,z,map},slot)=>({slot,id,x,y,z,map}));
  const objects=[...actors,iolo,citizen];
  const clients=players.map(({slot})=>slot&&worldGuest(slot,()=>{}));
  const packets=[],states=[],journal=[];
  let now=performance.now(),revision=1;
  function view(slot){
    const hero=actors[slot];
    const {x,y,z,map}=hero;
    return {ready:1,revision,radius:52,x,y,z,map,hero,players:locations,objects:objects.filter(o=>o!==hero)};
  }
  const engine={
    fpStatement:(...args)=>journal.push(args),
    fpReplyAccepted:words=>journal.push(words),
    _u7_fp_guest(){},_u7_fp_talking:()=>true,_u7_fp_talk_reply:()=>true,
    ccall(name,type,args,[slot]){
      assert.equal(name,'u7_fp_guest_state');
      return JSON.stringify(engine.follow===slot?{ready:0}:view(slot));
    },
    fpGround:new Uint16Array(105**2),fpSceneProps:[]
  };
  const dialog=multiplayerDialog({engine,dialogue:{}});
  const host=worldHost(engine,({slot,data})=>{
    packets[slot]=JSON.parse(data);
    clients[slot].receive(data);
    states[slot]=clients[slot].read().light;
  },dialog);
  host.roster(players);
  function update(){
    const state=view(0);
    host.update(now+=100,state,{...state,cells:engine.fpGround},false,'private');
  }
  function speak(slot,line=greeting){
    engine.fpTalkContext(slot);
    engine.fpStatement(line.face,line.speaker,line.line);
    dialog.spoken(line,line.line);
    engine.fpTalkContext(-1);
  }
  return {host,engine,dialog,actors,locations,objects,states,packets,journal,speak,update,reload:()=>revision++};
}

test('concurrent host and guest speech reaches only local bystanders without private details',()=>{
  const {host,actors,locations,objects,packets,states,speak,update,journal,engine}=campaign();
  actors[3].x=120;
  speak(0,{face:10,speaker:'Mayor',line:'Well met, Avatar'});
  speak(1);
  update();
  assert.deepEqual(host.nearby.map(o=>o.id),[45]);
  assert.deepEqual(states[1].nearby.map(o=>o.id),[46]);
  assert.equal(states[1].nearby[0].text,'Well met!');
  assert.deepEqual(states[2].nearby.map(o=>o.id),[46,45]);
  assert.equal(new Set(states[2].nearby.map(o=>o.serial)).size,2);
  assert.ok(!JSON.stringify(packets[2]).includes('private'));
  assert.equal(packets[3].nearby,undefined);
  assert.equal(journal.length,2);
  engine.fpTalkContext(0);
  engine.fpReplyAccepted('Yes');
  engine.fpTalkContext(-1);
  actors[2].map=1;
  actors[3].x=101;
  update();
  assert.deepEqual(states[2].nearby,[]);
  assert.equal(states[3].nearby[0].id,actors[0].id);
  assert.equal(states[3].nearby[0].speaker,'Mira');
  assert.equal(journal.at(-1),'Yes');
  locations[1].dungeon=1;
  update();
  assert.deepEqual(host.nearby,[]);
  locations[1].dungeon=0;
  objects.splice(objects.indexOf(iolo),1);
  update();
  assert.deepEqual(host.nearby,[]);
  assert.equal(states[3].nearby.length,1);
});

test('a public answer requires usecode acceptance, never a guest payload or a guessed prompt',()=>{
  const {host,engine,dialog,states,journal,speak,update}=campaign();
  speak(1);
  engine.fpTalkContext(1);
  dialog.request({kind:'speech',choosing:true,choices:[{text:'private',reply:2}]});
  engine.fpTalkContext(-1);
  const {serial}=dialog.snapshot(1);
  const attempt={type:'reply',serial,choice:0,text:'forged',line:'forged'};
  host.input(2,JSON.stringify(attempt),5);
  host.input(1,JSON.stringify({...attempt,choice:5}),6);
  host.input(1,JSON.stringify(attempt),7);
  update();
  assert.equal(states[1].prompt.choices[0].text,'private');
  assert.equal(states[2].prompt,null);
  assert.deepEqual(states[2].nearby.map(o=>o.reply),[false]);
  assert.equal(journal.length,1);
  engine.fpTalkContext(1);
  engine.fpReplyAccepted('Job');
  engine.fpTalkContext(-1);
  update();
  assert.equal(states[2].nearby[0].text,'Job');
  assert.equal(host.nearby[0].id,21);
  assert.equal(journal.at(-1),'Job');
});

test('books, spectators, disconnected slots and reloaded worlds have no speech backlog',()=>{
  const {host,dialog,engine,states,speak,update,reload}=campaign();
  dialog.spoken(greeting,'book');
  update();
  assert.deepEqual(host.nearby,[]);
  speak(1);
  engine.follow=2;
  update();
  assert.equal(host.nearby.length,1);
  assert.deepEqual(states[2].nearby,[]);
  host.roster(players.filter(p=>p.slot!==1));
  host.roster(players);
  engine.follow=0;
  update();
  assert.deepEqual(host.nearby,[]);
  assert.deepEqual(states[2].nearby,[]);
  speak(1);
  update();
  assert.equal(host.nearby.length,1);
  reload();
  update();
  assert.deepEqual(host.nearby,[]);
  assert.deepEqual(states[2].nearby,[]);
  host.close();
});
