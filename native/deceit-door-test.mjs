import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCaveMap} from '../dist/first-person/atlas-caves.js';
import {walkingRoute} from '../dist/first-person/footpath.js';

// The west and east leaves are separate native doors. Only P to a
// remembered marker knows the floor beyond a still-closed gate.
async function cross({gate:[x,y],mode,dy,east,open=false,locked=true,both=false,late=false,
                      offset=3,distance=7,angle=0,field=false}){
  const map=createCaveMap();
  const leaf=(id,shape,frame,x,magicLock)=>({id,shape,x,y,z:0,w:4,d:1,h:5,
    frame:frame+(magicLock?3:0),door:true,solid:true,magicLock,locked:magicLock});
  const doors=[leaf(1,432,4,x,both||east&&locked),leaf(2,270,16,x+4,both||!east&&locked)];
  const through=field?!east:east;
  const usable=doors[Number(through)];
  function swing(o){
    assert.equal(o.magicLock,false);
    const right=o===doors[1];
    Object.assign(o,{shape:right?376:433,frame:o.frame+1,x:right?x+4:x-3,w:1,d:4});
  }
  if(open)swing(doors[Number(east)]);
  if(field)doors.push({id:3,shape:895,x:east?x+3:x,y,z:0,w:3,d:1,h:1});
  const calls=[];
  function footing(a,b){
    if(a<x-3||a>x+4||Math.abs(b-y)>8)return -1;
    const door=doors.find(o=>a<=o.x&&a>o.x-o.w&&b<=o.y&&b>o.y-o.d);
    return !door?0:!door.door||door.magicLock||door.d===4?-1:-2;
  }
  const walker=walkingRoute(null,footing,undefined,undefined,map,id=>{
    calls.push(id);
    assert.equal(id,usable.id);
    return true;
  });
  let at={x:x+(east?-offset:offset+1),y:y-distance*dy,z:0,dungeon:true,map:0,hp:20,revision:1,objects:doors};
  const marker=mode==='mark'||mode==='lock';
  const end={x:marker?at.x:x,y:mode==='lock'?y:y+4*dy};
  function survey(s){
    const cells=Array.from({length:33**2},(_,k)=>{
      const a=s.x+k%33-16,b=s.y+Math.floor(k/33)-16;
      return a>=x-3&&a<=x+4&&Math.abs(b-y)<=8?1:48;
    });
    map.survey({...s,cells,radius:16});
    walker.survey(doors);
  }
  if(mode==='mark')survey({...at,...end});
  survey(at);
  if(marker){
    assert.ok(map.mark(end.x,end.y));
    if(late)walker.survey([]);
    const path=await walker.plan(at,map.waypoint);
    assert.ok(path);
    if(!late&&!both&&mode==='mark')assert.equal(path.find(p=>p.y===y).x>x,through);
    assert.ok(walker.begin(at,map.waypoint,0));
    if(late)walker.survey(doors);
  }else{
    if(!open)assert.equal(map.tile(x,y+dy),0);
    assert.ok(walker.explore(at,(dy===1?Math.PI:0)+angle,0,mode==='turn'?end:undefined));
  }
  for(let tick=1;tick<=40;tick++){
    const step=walker.update(at,map.waypoint,tick*.15);
    if(step.message||step.replan){
      if(both||mode==='lock'){
        assert.match(step.message,/Magically locked/);
        assert.ok((y-at.y)*dy>0);
      }else if(mode==='passage')assert.equal(at.y,y+8*dy);
      else assert.deepEqual([at.x,at.y],[end.x,end.y]);
      assert.deepEqual(calls,open&&!field||both||mode==='lock'?[]:[usable.id]);
      return;
    }
    if(step.opening){
      assert.equal(step.dx,0);
      assert.equal(step.dy,0);
      swing(usable);
      survey(at);
      continue;
    }
    at={...at,x:at.x+step.dx,y:at.y+step.dy};
    assert.equal(footing(at.x,at.y),0);
    if(at.y===y)assert.equal(at.x>x,through);
    map.walk(at);
  }
  assert.fail('Did not finish the crossing');
}

for(const mode of ['mark','turn','passage']){
  test('Deceit '+mode+' uses the open or unlocked half of each double gate in either direction',async()=>{
    for(const gate of [[2743,1068],[2663,940],[2727,894]])for(const dy of [-1,1])for(const east of [true,false]){
      const approach={gate,dy,east,mode};
      await cross(approach);
      await cross({...approach,open:true});
      await cross({...approach,open:true,locked:false});
    }
  });
}

test('The party rechecks newly visible doors and still stops for a fully locked gate',async()=>{
  const approach={gate:[2743,1068],dy:-1,east:true,mode:'mark'};
  await cross({...approach,late:true,offset:1});
  await cross({...approach,both:true});
  await cross({...approach,both:true,mode:'turn'});
  await cross({...approach,mode:'lock',offset:1});
});

test('P can start beside a jamb or use the other unlocked door when the opening is unsafe',async()=>{
  const approach={gate:[2663,940],mode:'passage',dy:-1,east:false};
  await cross({...approach,distance:1,angle:.2});
  await cross({...approach,distance:2,offset:2,open:true,locked:false});
  for(const mode of ['mark','turn','passage'])
    await cross({...approach,mode,offset:1,open:true,locked:false,field:true});
});
