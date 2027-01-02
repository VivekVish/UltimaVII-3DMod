const path='/first-person/blackgate/gamedat/';
const point=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<3072&&y<3072
  ?{x,y,name:'Flying carpet'}:null;

// The boarding script belongs to the woven panels. A route can end
// standing on the deck, looking at a seat or straight over the rug.
export function boardingTile(state,objects,hover,returning=false){
  if(state.map||state.dungeon||state.ship||state.combat||state.locked||state.z>2)return;
  // A follower stepping into the sightline on arrival must not replace
  // the boarding prompt. Only use a real panel directly underfoot.
  if(returning&&hover?.party)hover=null;
  if(hover&&(hover.shape!==292||hover.actor||hover.z!==1||hover.frame<12||hover.frame>15))return;
  // At the end of a return route the reticle can be over a seat
  // farther along this carpet. Use the real panel under the player
  // rather than activating a seat beyond interaction range.
  if(returning&&hover&&Math.max(Math.abs(hover.x-state.x),Math.abs(hover.y-state.y))>3&&
      objects.some(o=>!o.actor&&o.shape===840&&o.z===0&&o.x===hover.x&&o.y===hover.y))
    hover=null;
  const {x,y}=hover??state;
  if(Math.max(Math.abs(x-state.x),Math.abs(y-state.y))>3)return;
  return objects.find(o=>!o.actor&&o.shape===840&&o.x===x&&o.y===y&&o.z===0);
}

// Saves predating the atlas marker still contain the complete parked barge.
// Verify the 12-byte 961 record AND several cobalt rug panels within its
// footprint. Panels can straddle a superchunk boundary. Do not reveal the
// untouched carpet near the cave entrance, or mark a ship or an airborne rug.
export function previousLanding(fs,flown=false){
  if(!fs)return null;
  const barges=[],panels=new Set();
  for(const file of fs.readdir(path)){
    if(!/^u7ireg[0-9a-f]{2}$/i.test(file))continue;
    const region=parseInt(file.slice(-2),16);
    if(region>=144)continue;
    const bytes=fs.readFile(path+file),ox=region%12*256,oy=Math.floor(region/12)*256;
    for(let i=0;i+10<bytes.length;i++){
      const len=bytes[i];
      if(len===10&&bytes[i+3]===0x48&&(bytes[i+4]&3)===3){
        panels.add((oy+bytes[i+2])*3072+ox+bytes[i+1]);
      }else if(len===12&&bytes[i+3]===0xc1&&bytes[i+4]===3&&i+12<bytes.length){
        const x=ox+bytes[i+1],y=oy+bytes[i+2],w=bytes[i+5],d=bytes[i+6];
        if(!flown&&x===630&&y===1052||w*d!==72||w+d!==18)continue;
        if(bytes[i+7]||bytes[i+8]&~6||bytes[i+9]||bytes[i+10]||bytes[i+11]||bytes[i+12])continue;
        barges.push({x,y,w,d});
      }
    }
  }
  for(const {x,y,w,d} of barges){
    let found=0;
    for(let j=0;j<d;j++)for(let i=0;i<w;i++)
      if(panels.has((y-j)*3072+x-i)&&++found>=8)return point(x-w/2,y-d/2);
  }
  return null;
}

export function carpetMarker(engine){
  let parked,aboard,returning=false,flown=false;
  return {
    load(saved){
      aboard=null;
      flown=saved?.flown===true;
      parked=saved&&!flown?point(saved.x,saved.y):undefined;
      returning=!!parked&&saved.returning===true;
    },
    save(){return parked&&!aboard?{x:parked.x,y:parked.y,returning}:flown?{flown:true}:undefined;},
    observe({ship,vehicles}){
      // Guest flights are saved at a safe landing determined by the engine.
      // Remember discovery even if that landing is the original launch site.
      if(vehicles?.some(v=>v.kind==='carpet'&&!v.parked)){
        flown=true;
        if(!ship?.carpet){aboard=parked=null;returning=false;return;}
      }
      if(ship?.carpet){
        aboard=ship;
        parked=null;
        returning=false;
      }else if(aboard){
        parked=point(aboard.x-Math.floor(aboard.w/2),aboard.y-Math.floor(aboard.d/2));
        aboard=null;
      }
    },
    get location(){
      // Only consult old archives when the atlas is opened.
      if(parked===undefined){
        try{parked=previousLanding(engine.FS,flown);}catch{parked=null;}
      }
      return parked;
    },
    // Quest guidance must not scan legacy saves or reveal an unused rug.
    get parked(){return parked;},
    get detour(){return returning?parked:null;},
    select(on){returning=!!on&&!!parked;}
  };
}
