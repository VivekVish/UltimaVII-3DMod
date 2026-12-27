// A ship's two sails or a cart's two draft horses carry the quality of
// the deed (scroll 797). The sailing script accepts any scroll frame.
const ships=new Map([
  [14,'The Scaly Eel'],[15,'The Beast'],[17,'The Nymphet'],
  [18,'The Lusty Wench'],[19,'The Dragon’s Breath'],[44,'Golden Ankh']
]);
const carts=new Map([[28,'Fletcher’s cart'],[29,'Brikabrak’s cart']]);
const wrap=n=>(n+3072)%3072;

// The halves can straddle a region or the world seam. Check both before
// accepting a position so scenery and stray bytes in a save cannot mark
// a vehicle. The low frame bits give the facing, bit 5 swaps the axes.
function locate(parts,positions){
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
    positions.set(quality,{name:(cart?carts:ships).get(quality),kind:cart?'cart':'ship',
      x:wrap(a.x+(across?along:side)),y:wrap(a.y+(across?side:along)),frame:a.frame});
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
        if(shape!==251&&shape!==796)continue;
        parts.push({shape,frame:bytes[i+4]>>2,z:bytes[i+5]>>4,quality:bytes[i+6],
          x:region%12*256+bytes[i+1],y:Math.floor(region/12)*256+bytes[i+2]});
      }
    }
    locate(parts,positions);
  }catch{/* An incomplete archive must not prevent opening the map. */}
  return positions;
}

export function vehicleMarkers(engine){
  const live=new Map();
  let saved,aboard;
  return {
    reset(){saved=aboard=undefined;live.clear();},
    observe({objects,ship,map,vision,wizardEye}){
      if(map||vision||wizardEye)return;
      aboard=ship&&!ship.carpet?ship:null;
      if(objects?.some(o=>o.shape===251||o.shape===796))locate(objects,live);
    },
    get saved(){return saved??=savedVehicles(engine.FS);},
    owned(){
      const points=[];
      for(const deeds of [ships,carts])for(const quality of deeds.keys()){
        if(!engine._u7_fp_party_has(797,-1,quality))continue;
        const p=live.get(quality)??this.saved.get(quality);
        if(!p)continue;
        if(aboard&&p.kind==='ship'&&p.x===wrap(aboard.x-aboard.w/2)&&p.y===wrap(aboard.y-aboard.d/2))continue;
        points.push(p);
      }
      return points;
    }
  };
}
