const king=[23,'Lord British',{x:936,y:1169,name:'Castle Britannia'}];
const nystul=[24,'Nystul',{x:930,y:1177,name:'Castle Britannia'}];
const batlin=[26,'Batlin',{x:823,y:1328,name:'Fellowship headquarters'}];
const rudyom=[74,'Rudyom',{x:1638,y:1255,name:'Rudyom’s workshop'}];

export const courtFlags=[0xdd,0x99,0x9b,0xda,0x90];
export const courtTopics={
  orb:{23:['Orb of the Moons']},
  medallion:{26:['medallion']},
  rudyom:{74:['blackrock','experiments','transmuter']}
};

export function courtQuests(has,heard,add,step,pack,partyHas,nearby){
  const visit=(person,text)=>step(text,false,person[2],person);
  const orb=has(0xdd),metNystul=has(0x99),metBatlin=has(0x9b),gone=has(0xda);
  // 0417:024b sets dd only on delivery. A failed handoff removes the
  // topic from this conversation, but the king offers it on the next.
  if(heard(23,'Thine hands are too full to take the Orb'))
    add('orb','The Orb of the Moons','Castle Britannia',[
      orb?step('Lord British lent you his Orb of the Moons.',true):
        visit(king,'Make room in your pack. Speak to Lord British again about the Orb of the Moons.')
    ]);

  // Induction (91) succeeds even if the medallion does not fit.
  // Batlin offers the missed handoff until 041a:05f1 records delivery.
  const received=has(0x90);
  if(has(0x91)&&(!received||heard(26,'receive thy Fellowship medallion')))
    add('medallion','The Fellowship medallion','Britain',[
      received?step('Batlin gave you your Fellowship medallion.',true):
        gone?step('Batlin left before you could collect the medallion.',true):
        visit(batlin,'Make room in your pack and ask Batlin for your Fellowship medallion.')
    ]);

  // 0417:0564 and 036b are specific referrals. Neither merely hearing
  // about magic nor learning who leads the Fellowship is a request.
  if(heard(23,'Er... try talking to him.'))
    add('nystul','The court mage','Castle Britannia',[
      metNystul?step('You spoke to Nystul, Lord British’s mage.',true):
        visit(nystul,'Lord British suggested speaking to Nystul about the trouble with magic.')
    ]);
  if(heard(23,'visit the Fellowship Headquarters here in Britain and speak with Batlin'))
    add('batlin','A visit to the Fellowship','Britain',[
      metBatlin?step('You met Batlin, leader of the Fellowship.',true):
        gone?step('Batlin has vanished.',true):
        visit(batlin,'Lord British suggested meeting Batlin at Fellowship headquarters in Britain.')
    ]);

  // 0417:05ae names the mage. 044a:0042 only records an introduction.
  // The experiment can be understood from the notebook or from Rudyom.
  if(!has(0x65))return;
  const steps=[step('Lord British asked you to investigate Rudyom’s work with blackrock in Cove.',true)];
  const read=pack?.read?.(642,-1,3);
  const explained=heard(74,'that wand-like thing');
  if(read)steps.push(step('You read Rudyom’s notes on the blackrock transmuter.',true));
  if(explained){
    steps.push(step('Rudyom explained the transmuter and offered you his wand.',true));
    if(partyHas(pack,771))steps.push(step('The party has Rudyom’s Wand.',true));
    else{
      const wand=nearby.find(o=>o.shape===771&&!o.actor&&!o.hidden&&!o.invisible&&
        Math.abs(o.x-1628)<=16&&Math.abs(o.y-1249)<=14);
      steps.push(step('Optional · Take Rudyom’s Wand from his workshop with R.',false,
        wand?{name:'Rudyom’s Wand',x:wand.x,y:wand.y}:rudyom[2]));
    }
  }else if(!read){
    const notes=heard(74,'I wrote them all down in my notebook');
    if(notes&&partyHas(pack,642,-1,3))steps.push(step('Read Rudyom’s notebook in your inventory (I).',false));
    else steps.push(visit(rudyom,notes?'Read Rudyom’s notebook in the workshop or ask him about the transmuter.':
      'Ask Rudyom about blackrock and his experiments.'));
  }
  add('rudyom','Rudyom’s experiments','Cove',steps);
}
