import {requirements} from './spells.js';

// The Orb lands on the mainland. The ferryman is object 009b, not an
// actor. Only his script and the shore horn (0378) may move the deck.
export const ferryPin=p=>p?.x===512&&p.y===1624&&p.name==='Misty Channel ferry';
export const shoreHorn=o=>o?.shape===888&&o.frame===1&&!o.actor&&
  (o.x===510||o.x===449)&&o.y===1619&&o.z===2;
export const ferryman=o=>o?.shape===155&&!o.actor&&o.y===1622&&o.z===1&&o.x>=456&&o.x<=504;
const island=p=>p.x>=112&&p.x<=446&&p.y>=1310&&p.y<=1744;

export function ferryRoute(s,mark,objects){
  if(!mark||!objects||s.map||s.ship||s.dungeon||s.vision||s.wizardEye||
      s.x<408||s.x>600||s.y<1550||s.y>1694)return;
  const east=s.x>=496,west=s.x<=463;
  const inquiry=mark.name==='The Ferryman'&&mark.x===447&&mark.y===1624;
  const leave=inquiry&&(east||west)||east&&(ferryPin(mark)||island(mark))||west&&mark.x>=515;
  const exit=west&&island(mark)&&s.x>442||east&&mark.x>526&&s.x<517;
  if(!leave&&!exit)return;
  const leg=(name,x,y,z,focus)=>({name,x,y,z,focus,passage:true,channel:true,toward:mark});
  if(exit)return leg(east?'Mainland pier':'Skara Brae pier',east?520:439,1624,2);
  const berth=east?504:456;
  // From the distant gate the road planner knows the stone quay, not
  // the moving deck. Wait until a short, local walk can see the guide.
  if(Math.abs(s.x-berth)>36||Math.abs(s.y-1624)>36)
    return leg('Misty Channel ferry',east?512:447,1624,2);
  const guide=objects.find(ferryman);
  if(guide?.x===berth)return leg('The Ferryman',berth,1624,1,
    {x:berth-.5,y:1621.5,height:1.92});
  const horn=objects.find(o=>shoreHorn(o)&&o.x===(east?510:449));
  if(horn)return leg('Ferry horn',horn.x,1619,2,{x:horn.x,y:1618,height:1.63});
}

// The spell is never cast implicitly. L casts the actual bookmark.
export function seancePrompt(spell){
  if(!spell?.book)return 'Seance requires a spellbook';
  if(!spell.learned)return 'Learn Seance from a mage';
  if(!spell.ready)return 'Seance · '+requirements(spell,spell).reason;
  return spell.mark===38?'L Cast Seance · '+spell.cost+' mana':'B Spellbook · Fourth circle · Seance';
}

export function passageFare(face,replies,line,gold){
  if(face!==285||replies.length!==2||!replies.includes('Yes')||!replies.includes('No')||
    !line.includes('Wilt thou pay my price'))return '';
  return 'Passage · 2 gold for the party · Carrying '+gold+(gold<2?' · Short by '+(2-gold):'');
}
