export const denFlags=[0x2a5,0x2a6,0x2a7,0x2c3,0x2e1,0x2e2];
const tavern={name:'The Fallen Virgin',x:1606,y:1825};
const blacktooth=[226,'Blacktooth',tavern];
const mole=[227,'Mole',{name:'House of Games',x:1547,y:1960}];
const prisoners=[
  {id:220,name:'Sullivan',gate:1545,flag:0x2e2,key:247,line:'release me from my cell'},
  {id:240,name:'Anton',gate:1559,flag:0x2e1,key:228,line:'Truly thou possesseth great honor'}
];
const relayed=heard=>heard(227,'Blackie misses me?');

// A conversation can change an intention. Record an actual meeting or
// departure separately, only while the party is there to see it.
export function followVisits(flags,history,at,engine){
  if(!at||at.map!==0||at.wizardEye||at.vision||at.locked||at.combat||at.ship)return;
  const heard=(id,line)=>history.talks.some(t=>t.lines.some(l=>l.face===id&&!l.reply&&l.text.includes(line)));
  const near=(id,range=14)=>at.objects?.find(o=>o.npc===id&&o.hp>0&&!o.asleep&&o.z===at.z&&
    Math.max(Math.abs(o.x-at.x),Math.abs(o.y-at.y))<=range);
  if(flags.has(0x1cd))engine._u7_fp_visit?.(132);
  if(flags.has(0x2a6)&&flags.has(0x2a5)&&flags.has(0x2a7)&&relayed(heard)){
    engine._u7_fp_visit?.(226);
    const a=near(226),b=near(227);
    if(a&&b&&!at.dungeon&&Math.abs(a.x-tavern.x)<16&&Math.abs(a.y-tavern.y)<16&&
        Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=10)history.witness(226);
  }
  for(const {id,flag,line} of prisoners){
    if(!flags.has(flag)||!heard(id,line))continue;
    engine._u7_fp_visit?.(id);
    // The back wall of Anton's cell is 23 tiles from his first stop.
    // The journal may refresh after he has reached it.
    const o=near(id,24);
    if(o&&o.y>1759&&o.y<1800&&o.x>1518&&o.x<1582)history.witness(id);
  }
}

export function denQuests(has,heard,add,step,pack,partyHas){
  const saw=id=>pack?.visits?.includes(id);
  const visit=(actor,text)=>step(text,false,actor[2],actor);
  const a=has(0x2a5),b=has(0x2a7),report=has(0x2a6),message=relayed(heard);
  if(a||b||report){
    const steps=[];
    if(a)steps.push(step('Blacktooth misses his old shipmate.',true));
    if(b)steps.push(step('Mole fears he pushed Blacktooth too hard to join the Fellowship.',true));
    if(message)steps.push(step('You told Mole that Blacktooth misses him.',true));
    if(report)steps.push(step('You carried Mole’s words back to Blacktooth.',true));
    if(!a)steps.push(visit(blacktooth,'Ask Blacktooth how the Fellowship changed his friend.'));
    else if(!b)steps.push(visit(mole,'Ask Mole about his old mates and his life as a pirate.'));
    else if(!message)steps.push(visit(mole,'Tell Mole that Blacktooth misses him.'));
    else if(!report)steps.push(visit(blacktooth,'Tell Blacktooth what Mole said.'));
    else if(!saw(226))steps.push(step('Look for the two friends at the tavern from 21∶00 to midnight.',false,tavern));
    else steps.push(step('You saw Blacktooth and Mole together at the tavern.',true));
    add('pirates','Blacktooth and Mole','Buccaneer’s Den',steps);
  }
  const confessed=heard(220,'pretend to be thee')||heard(220,'posing as `the Avatar');
  const tax=heard(220,'Britannian Tax Council');
  if(!has(0x2c3)&&!confessed&&!tax&&!has(0x2e1)&&!has(0x2e2)&&!heard(220,'Sullivan'))return;
  const steps=[];
  if(confessed)steps.push(step('Sullivan admitted passing himself off as the Avatar.',true));
  if(tax)steps.push(step('Sullivan collected taxes for a fictitious Britannian Tax Council.',true));
  if([220,240].some(id=>heard(id,'apprenticed to the sage Alagner')))steps.push(step('Anton was apprenticed to Alagner.',true));
  const cell=({gate,name})=>({x:gate,y:1760,name:name+'’s cell'});
  const [west,east]=prisoners;
  if(!has(west.flag)&&!confessed)steps.push(step('Face the west grille and ask Sullivan about the Avatar.',false,cell(west)));
  if(!has(east.flag)&&!has(0x2c3))steps.push(step('Speak to Anton through the east grille.',false,cell(east)));
  const locked=prisoners.filter(p=>!has(p.flag)),key=p=>partyHas(pack,641,-1,p.key);
  if(locked.length&&!locked.some(key))steps.push(step('Look for the cell keys on Grod, south of the bars.',false,
    {x:1550,y:1766,name:'Torture chamber'}));
  for(const p of prisoners){
    if(!has(p.flag)){
      if(key(p))steps.push(step('Face '+p.name+'’s grille. Press R to unlock it with the matching key.',false,cell(p)));
      continue;
    }
    steps.push(step('Unlocked '+p.name+'’s cell.',true));
    if(!heard(p.id,p.line))steps.push(step('Open the gate and speak to '+p.name+'.',false,cell(p)));
    else if(!saw(p.id))steps.push(step('Keep the gate open and step aside for '+p.name+'.',false,cell(p)));
    else steps.push(step(p.name+' walked out of his cell.',true));
  }
  add('cells','Prisoners of Buccaneer’s Den','Buccaneer’s Den',steps);
}
