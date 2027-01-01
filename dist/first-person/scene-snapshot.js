// Sprite 4 also belongs to cannon and spell impacts. Identify the object
// before Exult removes it, using the same half-height offset as combat.cc.
// Scenery near a map edge can be in the neighbouring copy of the world.
export function explosionSource(objects,x,y,z){
  return objects.find(o=>(o.shape===914||o.shape===704)&&
    (o.x-x)%3072===0&&(o.y-y)%3072===0&&o.z+Math.floor(o.h/2)===z);
}

// Older engines provide the same scene via the regular detail-2 snapshot.
export function sceneSnapshot(engine,slot=0){
  if(!slot&&!engine._u7_fp_scene)
    return JSON.parse(engine.ccall('u7_fp_state','string',['number'],[2]));
  const scene=JSON.parse(slot?engine.ccall('u7_fp_guest_state','string',['number','number'],[slot,2]):
    engine.ccall('u7_fp_scene','string',[],[]));
  if(!scene.ready)return scene;

  // append_object in first-person.cc leaves the names of plain scenery in
  // place. Expand its borrowed integer buffer before calling Exult again.
  const data=engine.fpSceneProps,objects=scene.objects;
  let offset=0;
  for(let i=0;i<objects.length;i++){
    const name=objects[i];
    if(typeof name!=='string')continue;
    objects[i]={
      id:data[offset],x:data[offset+1],y:data[offset+2],z:data[offset+3],
      shape:data[offset+4],frame:data[offset+5],name,
      w:data[offset+6],d:data[offset+7],h:data[offset+8],
      actor:0,npc:-1,party:0,solid:data[offset+9],door:0,light:data[offset+10],
      building:data[offset+11],roof:data[offset+12],body:data[offset+13],
      facing:data[offset+14],female:0,human:data[offset+15],movable:0,theft:0,container:0
    };
    offset+=16;
  }
  if(offset!==data.length)throw new Error('Unexpected scenery buffer length');
  return scene;
}
