// A ship's two sails or a cart's two draft horses carry the quality of
// the deed (scroll 797). The sailing script accepts any scroll frame.
const ships=new Map([
  [14,'The Scaly Eel'],[15,'The Beast'],[17,'The Nymphet'],
  [18,'The Lusty Wench'],[19,'The Dragon’s Breath'],[44,'Golden Ankh']
]);
const carts=new Map([[28,'Fletcher’s cart'],[29,'Brikabrak’s cart']]);
export function vehicleLabel({kind,quality,id},fleet){
  if(kind==='ship'&&ships.has(quality))return 'Ship · '+ships.get(quality);
  if(kind==='cart'&&carts.has(quality))return carts.get(quality);
  const title=kind==='carpet'?'Flying carpet':kind==='cart'?'Cart':'Ship';
  const peers=fleet.filter(v=>v.kind===kind);
  return peers.length>1?title+' '+(1+peers.filter(v=>v.id<id).length):title;
}
const wrap=n=>(n+3072)%3072;

// The map pin stays on the hull. Each lowered plank is three tiles
// long and four wide. Its southeast anchor is at the tip on the east
// and south sides, at the hinge end on the west and north sides.
function landings(ship,quality,planks){
  const across=ship.frame&32,points=[];
  for(const o of planks){
    if(o.shape!==150||o.actor||o.z!==0||(o.frame&~2)!==(across?33:0))continue;
    if(o.quality!=null&&o.quality!==quality)continue;
    const positive=!(o.frame&2),anchor=positive?6:-3;
    if(wrap(o.x-ship.x)!==wrap(across?2:anchor)||wrap(o.y-ship.y)!==wrap(across?anchor:2))continue;
    const edge=positive?7:-6;
    for(const lane of [0,1,-1,2])points.push({
      x:wrap(ship.x+(across?lane:edge)),y:wrap(ship.y+(across?edge:lane))
    });
  }
  return points;
}

// The halves can straddle a region or the world seam. Check both before
// accepting a position so scenery and stray bytes in a save cannot mark
// a vehicle. The low frame bits give the facing, bit 5 swaps the axes.
function locate(parts,positions,planks=parts){
  const pairs=new Map();
  for(const o of parts){
    if(o.actor)continue;
    if(o.shape===251&&o.z===5&&!(o.frame&24)&&ships.has(o.quality)||
       o.shape===796&&o.z===0&&!(o.frame&16)&&carts.has(o.quality)){
      if(!pairs.has(o.quality))pairs.set(o.quality,[]);
      pairs.get(o.quality).push(o);
    }
  }
  for(const [quality,pair] of pairs){
    if(pair.length!==2)continue;
    const [a,b]=pair.sort((a,b)=>a.frame-b.frame);
    if((a.frame^b.frame)!==3)continue;
    const cart=a.shape===796,across=a.frame&32,gap=cart?-4:2;
    if(wrap(b.x-a.x)!==wrap(across?0:gap)||wrap(b.y-a.y)!==wrap(across?gap:0))continue;
    // Convert the lower-numbered part's southeast corner to the centre
    // of the 6×22 hull or 8×16 cart, including after a quarter turn.
    const side=cart?-4:0,along=cart?(a.frame&1?-8:4):(a.frame&1?1:-2);
    const point={name:(cart?carts:ships).get(quality),kind:cart?'cart':'ship',
      x:wrap(a.x+(across?along:side)),y:wrap(a.y+(across?side:along)),frame:a.frame};
    if(!cart)point.landings=landings(point,quality,planks);
    positions.set(quality,point);
  }
}

export function savedVehicles(fs){
  const path='/first-person/blackgate/gamedat/',parts=[],positions=new Map();
  if(!fs)return positions;
  try{
    for(const file of fs.readdir(path)){
      if(!/^u7ireg[0-9a-f]{2}$/i.test(file))continue;
      const region=parseInt(file.slice(-2),16);
      if(region>=144)continue;
      const bytes=fs.readFile(path+file);
      for(let i=0;i+6<bytes.length;i++){
        const len=bytes[i];
        if(len!==6&&len!==10||i+len>=bytes.length)continue;
        const shape=bytes[i+3]+((bytes[i+4]&3)<<8);
        if(shape!==251&&shape!==796&&shape!==150)continue;
        parts.push({shape,frame:bytes[i+4]>>2,z:bytes[i+5]>>4,quality:bytes[i+6],
          x:region%12*256+bytes[i+1],y:Math.floor(region/12)*256+bytes[i+2]});
      }
    }
    locate(parts,positions);
  }catch{/* An incomplete archive must not prevent opening the map. */}
  return positions;
}

export function vehicleMarkers(engine){
  const live=new Map(),surveys=new WeakMap();
  let saved,aboard;
  return {
    reset(){saved=aboard=undefined;live.clear();},
    observe({objects,ship,map,vision,wizardEye},scene=objects){
      if(map||vision||wizardEye)return;
      aboard=ship&&!ship.carpet?ship:null;
      if(!objects?.some(o=>o.shape===251||o.shape===796))return;
      // Movement samples include sails. Planks come from the full survey.
      if(!surveys.has(scene))surveys.set(scene,scene.filter(o=>o.shape===150));
      locate(objects,live,surveys.get(scene));
    },
    get saved(){return saved??=savedVehicles(engine.FS);},
    position(quality){return live.get(quality)??this.saved.get(quality);},
    park(quality,x,y){
      const last=live.get(quality);
      if(last?.x===x&&last.y===y)return;
      const cart=carts.has(quality);
      live.set(quality,{x,y,kind:cart?'cart':'ship',name:(cart?carts:ships).get(quality)});
    },
    // Saved waypoints contain only a name and coordinates. Resolve them
    // against this adventure, including ships moved since the last save.
    shipAt(mark){
      for(const [quality,name] of ships){
        if(name!==mark.name||!engine._u7_fp_party_has(797,-1,quality))continue;
        const ship=this.position(quality);
        if(ship&&ship.x===mark.x&&ship.y===mark.y)return ship;
      }
    },
    owned(active=[]){
      const points=[];
      for(const deeds of [ships,carts])for(const quality of deeds.keys()){
        if(active.some(v=>v.kind!=='carpet'&&v.quality===quality))continue;
        if(!engine._u7_fp_party_has(797,-1,quality))continue;
        const p=this.position(quality);
        if(!p)continue;
        if(aboard&&p.kind==='ship'&&p.x===wrap(aboard.x-aboard.w/2)&&p.y===wrap(aboard.y-aboard.d/2))continue;
        points.push(p);
      }
      return points;
    }
  };
}
