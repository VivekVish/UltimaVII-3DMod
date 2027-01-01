// Opt-in live smoke test. Use only synthetic commands. No game assets,
// microphone, personal names or campaign are needed for this check.
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {attachMultiplayer} from '../native/multiplayer.mjs';

const root=resolve(import.meta.dirname,'..');
const password=randomBytes(3).toString('hex');
const peers=[];
function peer(name){
  const client={},close=attachMultiplayer(client,root);
  const inbox=[],waiters=[];
  const send=packet=>client.ultimaMultiplayer({name,voice:false,relay:true,...packet});
  const wait=(type,check=()=>true)=>new Promise((resolve,reject)=>{
    const matches=event=>event.type===type&&check(event);
    const found=inbox.findIndex(matches);
    if(found!==-1)return resolve(inbox.splice(found,1)[0]);
    const timer=setTimeout(()=>reject(Error(name+' timed out waiting for '+type)),25000);
    waiters.push({matches,take(event){
      clearTimeout(timer);
      if(event.type==='closed'&&type!=='closed')reject(Error('Disconnected. '+event.message));
      else resolve(event);
    }});
  });
  client.onMultiplayer=event=>{
    const i=waiters.findIndex(w=>w.matches(event)||event.type==='closed');
    if(i===-1)inbox.push(event);
    else waiters.splice(i,1)[0].take(event);
  };
  const p={send,wait,close};
  peers.push(p);
  return p;
}
try{
  const host=peer('Test host');
  host.send({type:'host',password});
  const room=await host.wait('room');
  assert.ok(room.relay&&/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(room.address));
  const join={type:'join',password,address:room.address};
  const wrong=peer('Test visitor');
  wrong.send({...join,password:password+'x'});
  assert.match((await wrong.wait('closed')).message,/password/i);
  const guests=[1,2,3].map(n=>peer('Test guest '+n));
  const slots=await Promise.all(guests.map(async(g,i)=>{
    g.send(join);
    const me=await g.wait('room',e=>e.players.length===4);
    assert.ok(me.relay&&me.players.every(p=>!p.voice));
    g.send({type:'input',data:'input-'+i});
    assert.equal((await host.wait('input',e=>e.slot===me.slot)).data,'input-'+i);
    host.send({type:'state',slot:me.slot,data:'scene-'+i});
    assert.equal((await g.wait('state')).data,'scene-'+i);
    return me.slot;
  }));
  assert.deepEqual(slots.sort(),[1,2,3]);
  wrong.send(join);
  assert.match((await wrong.wait('closed')).message,/full/i);
  host.send({type:'leave'});
  await Promise.all(guests.map(g=>g.wait('closed')));
  console.log('PASS online game code, password rejection, four players, private scene updates, full room and teardown');
}finally{
  await Promise.all(peers.map(p=>p.close()));
}
