import test from 'node:test';
import assert from 'node:assert/strict';
import {conversationActor,conversationMotion} from '../dist/first-person/conversation-motion.js';

const actor={actor:1,x:2,y:0,z:0,hp:24,shape:806,npc:-1};
const bark={lineId:1,bark:true,barkText:'Hey!',face:-1,barkShape:806};

test('a bark uses the NPC number without taking over the portrait camera',()=>{
  const guard={...actor,id:1},paladin={...actor,id:2,npc:259,shape:247};
  const state={x:0,y:0,z:0,objects:[guard,paladin]};
  const motion=conversationMotion();
  const call=motion({...bark,face:259,barkShape:247},state,0);
  assert.equal(call.shot,null);
  assert.equal(call.barker,paladin);
  // Portrait 259 is a guard. Its numeric overlap with the paladin is
  // incidental, and the dialogue that follows still targets the guard.
  const reply=motion({active:true,face:259,lineId:2,line:'Hello.'},state,1);
  assert.equal(reply.barker,undefined);
  assert.equal(conversationActor(reply.shot,state,reply,guard.id),guard);
});

test('temporary barks stay on one matching actor as the scene updates',()=>{
  const motion=conversationMotion();
  const first={...actor,id:1},second={...actor,id:2,x:4};
  const state={x:0,y:0,z:0,objects:[{...actor,id:3,x:1,npc:258},
    {...actor,id:4,x:1,asleep:1},{...actor,id:5,x:1,shape:154},first,second]};
  assert.equal(motion(bark,state,0).barker,first);
  const moved={...first,x:6};
  state.objects=[second,moved];
  assert.equal(motion(bark,state,.2).barker,moved);
  state.objects=[second];
  assert.equal(motion(bark,state,.4).barker,undefined);
  assert.equal(motion({...bark,lineId:2},state,.6).barker,second);
  assert.equal(motion({...bark,lineId:3,barkShape:-1},state,.8).barker,undefined);
});
