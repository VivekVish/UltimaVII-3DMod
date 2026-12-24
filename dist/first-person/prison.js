// The road map represents the courtyard below the parapet. Lead the
// party down the actual stairs before asking for a long surface route.
// Keep the original pin in the atlas and keep its name for the Orb.
export function castleExit(s,mark){
  if(!mark||s.map||s.dungeon||s.ship||s.wizardEye||s.vision||
      mark.x>=877&&mark.x<=975&&mark.y>=1115&&mark.y<=1235)return;
  const {x,y,z}=s;
  const leg=(x,y,z,name)=>({x,y,z,name,passage:true,toward:mark});
  if(z>=5&&z<=6&&x>=881&&x<=895&&y>=1120&&y<1219){
    if(y<1155)return leg(890,1158,5,'South along the wall');
    if(y<1187)return leg(890,1190,5,'South battlement');
    return leg(890,1222,5,'Prison tower');
  }
  const landing=z>=5&&z<=6&&x>=887&&x<=927&&y>=1216&&y<=1225;
  if(landing&&x<923)return leg(926,1223,5,'East to the stairs');
  // Arrival allows two tiles of slack. Aim beyond the last tread so the
  // next plan starts on the courtyard floor, never two lifts above it.
  if(landing||x>=925&&x<=927&&y>=1217&&y<=1221&&z>0&&z<5)return leg(925,1214,0,'Down the stairs');
}

// Let the camera settle on the working end of each floor lever. Once
// the stone has turned, a passage waypoint replaces that lever.
export function prisonFocus(mark,objects,s){
  if(!mark?.passage)return;
  if(mark.name==='Weston’s cell'&&s.z===5)
    return {x:Math.max(890,Math.min(s.x,893)),y:1225,height:3.92};
  if(mark.name==='King’s study'&&s.z===0&&objects.some(o=>o.shape===406&&o.x===897&&o.y===1170))
    return {x:897,y:1170,height:.63};
  if(mark.name==='Royal storeroom'&&s.z===5)
    return {x:888,y:1132,height:3.78};
  if(mark.name==='Castle spellbook'&&(s.z===5||s.z===6))
    return {x:885,y:1127,height:2.67};
  if(s.z===0&&objects.some(o=>o.shape===787&&o.z===0&&o.x===mark.x&&o.y===mark.y))
    return {x:mark.x,y:mark.y,height:.56};
}

// These two grilles face the corridor south of the cells. Each prisoner
// can hear only the call made through his own locked gate.
function denCell(s,objects,aim,view){
  if(s.y<1760||s.y>1762||s.x<1543||s.x>1562||Math.abs(view.pitch)>.8)return;
  const north=Math.cos(view.yaw);
  if(north<.56)return;
  const crossing=s.x+Math.sin(view.yaw)*(s.y-1759)/north;
  const gate=objects?.find(o=>o.door&&o.locked&&o.shape===270&&o.frame===6&&
    (o.x===1547||o.x===1561)&&o.y===1759&&o.z===0&&
    crossing>=o.x-(o.w??4)+.5&&crossing<=o.x+.5);
  if(!gate)return;
  const npc=gate.x===1547?220:240;
  if(aim&&!aim.party&&aim.id!==gate.id&&aim.npc!==npc)return;
  const prisoner=objects.find(o=>o.npc===npc&&o.actor&&o.z===0&&o.hp>0&&!o.hostile&&!o.asleep&&
    o.y<1759&&s.y-o.y<=(npc===240&&s.x>=1557?14:10)&&Math.abs(o.x-s.x)<=10&&Math.abs(o.x-gate.x+2)<=6);
  if(prisoner)return {gate,prisoner};
}

// Weston wanders around the corner to the pallet in his L-shaped cell.
function inWestonCell(o){
  return o.npc===69&&o.actor&&o.z===5&&o.x>=881&&o.x<=894&&o.y>=1217&&o.y<=1230&&
    (o.y>=1226||o.x<=885);
}

// Weston's script (0445) looks for shape 394 around the Avatar. Either
// watchman can be on patrol. Keep the original face for speech and use
// the local actor only for framing and animation.
export function prisonSpeaker(face,s){
  if(s.map)return;
  // Anton and Sullivan call across the partition in Buccaneer's Den.
  // Grod can join in from the corridor behind the visitor.
  if(s.z===0&&[154,220,240].includes(face)&&s.x>=1536&&s.x<1568&&s.y>=1740&&s.y<1776)
    return s.objects.find(o=>o.actor&&o.npc===face&&o.z===0&&o.hp>0&&!o.asleep);
  if((face!==69&&face!==258)||s.z!==5)return;
  const weston=s.objects.find(inWestonCell);
  if(!weston||Math.max(Math.abs(weston.x-s.x),Math.abs(weston.y-s.y))>10)return;
  if(face===69)return weston;
  let guard,best=Infinity;
  for(const o of s.objects){
    if(!o.actor||o.shape!==394||o.hp<=0||o.asleep||o.z!==s.z)continue;
    const dx=o.x-s.x,dy=o.y-s.y,d=dx*dx+dy*dy;
    if(Math.max(Math.abs(dx),Math.abs(dy))<=24&&d<best){guard=o;best=d;}
  }
  return guard;
}

// A call through the barred door is an ordinary conversation. Leave the
// hovered object alone for every other action, including combat and spells.
export function atCell(s,objects,aim,view){
  if(s.map||s.combat||s.ship||s.locked||s.wizardEye||s.vision)return;
  if(s.z===0)return denCell(s,objects,aim,view);
  if(s.z!==5||
    s.x<889||s.x>894||s.y<1222||s.y>1224)return;
  const gate=objects?.find(o=>o.door&&o.locked&&o.shape===270&&o.frame===6&&
    o.x===893&&o.y===1225&&o.z===5);
  if(!gate||aim&&!aim.party&&aim.id!==gate.id&&aim.npc!==69)return;
  const south=-Math.cos(view.yaw);
  if(south<.56||Math.abs(view.pitch)>.8)return;
  const crossing=s.x+Math.sin(view.yaw)*(1225-s.y)/south;
  if(crossing<889.5||crossing>893.5)return;
  const prisoner=s.objects.find(o=>inWestonCell(o)&&!o.hostile&&!o.asleep&&o.hp>0&&Math.abs(o.x-s.x)<=10);
  if(prisoner)return {gate,prisoner};
}
