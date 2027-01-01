// 042d, 043e and 04a9 can reveal the imprisonment independently. A
// mention of Weston (including Snaz's joke) needn't say where he is.
const alina=[169,'Alina',{x:821,y:1701,name:'Alina in Paws'}];

// Offer the next subject only after Weston has raised it himself.
function topic(heard){
  if(heard(69,'tyranny of the class system'))return 'Ask about the class system.';
  if(heard(69,'my wife Alina'))return 'Ask why his family was starving.';
  if(heard(69,'I am from Paws'))return 'Ask about poverty in Paws.';
  if(heard(69,'left to rot here in this prison'))return 'Ask about prison and his circumstances.';
  return 'Ask Weston about his job.';
}

export function westonQuests(has,heard,add,step,king){
  // 0445:030f records the promise. Saying no at 0315 ends the exchange.
  // 0417:068a pardons Weston and immediately removes him from the cell.
  const pardoned=has(0xcc),promised=has(0xcd)||pardoned;
  if(!promised){
    if(heard(69,'Weston lowers his head.'))return;
    const imprisoned=heard(45,'He now resides in the prison')||
      heard(45,'Weston is now living in our local prison')||
      heard(62,'Weston now sits in the castle prison')||
      heard(169,'Mine husband is imprisoned in Britain')||
      heard(69,'left to rot here in this prison');
    if(!imprisoned)return;
  }
  const steps=[step(promised?'Weston asked for help.':
    'Speak to Weston in the castle prison. Track this quest for directions through hidden passages.',
    promised,'Castle Britannia')];
  if(promised)steps.push(step(pardoned?'Lord British pardoned Weston.':
    'Ask Lord British about Weston.',pardoned,'Castle Britannia',king));
  else steps[0].topic=topic(heard);
  add('weston',promised?'Weston’s plea':'The prisoner in Britain','Britain',steps);

  // 04a9:00a7 is news from the family, never a condition of the pardon.
  if(!pardoned)return;
  const news=heard(169,'Mine husband was pardoned by Lord British');
  if(news||heard(69,'my wife Alina')||heard(169,'mine husband, Weston, to return from Britain'))
    add('alina','Weston’s family','Paws',[step(news?'Alina has heard of Weston’s pardon.':
      'Optional · Visit Alina in Paws. Ask about her job, then Weston.',news,alina[2],alina)]);
}

// The first part of the route to the king's supplies shares Weston's
// passages and stairway. At the top, turn north before the prison.
export function royalArrival(step,at){
  const {x,y,z,dungeon,ship,objects=[]}=at;
  if(dungeon||ship||x<877||x>974||y<1116||y>1232)return;
  function mark(name,x,y,hint){
    step.point={name,x,y};
    step.localHint=hint;
  }
  if(step.study)return mark('King’s study',897,1170,
    x<=905&&x>=895&&y>=1168&&y<=1176?'Search the nightstand. Take only the key.':
      'Find the king’s study in the west wing.');
  if(z>=5&&z<=6&&x>=881&&x<=927&&y>=1120&&y<=1225){
    if(x>891&&y>=1216)return mark('West battlement',888,1222,'Walk west along the wall and turn north before the prison.');
    // The road map can't see the parapet above the hidden corridor.
    // Keep each leg within the local pathfinder's 39-tile reach.
    if(y>1194)return mark('South battlement',890,1191,'Follow the wall north past the prison tower.');
    if(y>1163)return mark('North battlement',890,1160,'Stay on the wall and continue north.');
    const door=objects.find(o=>o.door&&o.z===5&&o.x===890&&o.y===1132&&o.shape===270);
    if(y>=1132&&door){
      mark('Royal storeroom',888,1133,'The key in your pack opens the storeroom door.');
      step.approach={...step.point,z:5,passage:true,focus:{id:door.id,x:888.5,y:1132,height:3.9}};
      return;
    }
    if(y<=1142&&objects.some(o=>o.shape===761&&o.x===885&&o.y===1127&&o.z===5))
      return mark('Castle spellbook',885,1127,'Look for the spellbook beside the shield. Press R to pick it up.');
    if(y<1132)return mark('Royal storeroom',888,1127,'Search the storeroom for magic supplies.');
    return mark('Royal storeroom',888,1133,'Follow the battlement north to the locked storeroom.');
  }
  // The hall shortcut may already be open after visiting Weston.
  // Keep the route across the one-lift plinth beside the sundial.
  if(z<=1&&y>=1152&&y<=1215&&x>=897&&
      objects.some(o=>o.x===926&&o.y===1215&&o.z===0&&o.frame===1&&(o.shape===828||o.shape===845)))
    return mark('Castle prison stairs',925,1223,'Walk south through the opening just west of the castle entrance.');
  westonArrival(step,z===1?{...at,z:0}:at);
}

// Only tracking opts into a route through the secret passages. Read the
// rotated wall panels, since other levers can move the same panels.
export function westonArrival(step,{x,y,z,dungeon,ship,objects=[]}){
  if(dungeon||ship)return;
  const back=!!step.contact;
  function direct(x,y,name,localHint){
    delete step.contact;
    step.point={x,y,name};
    step.localHint=localHint;
  }
  // Stop by the west end of the gate, within speaking distance even
  // when Weston walks back to the far corner of the cell.
  const cell=hint=>direct(890,1223,'Weston’s cell',hint);
  const stairs=hint=>direct(925,back?1216:1223,'Castle prison stairs',hint);
  const wall=x>=887&&x<=927&&y>=1216&&y<=1224&&z>=5&&z<=6;
  const stair=x>=925&&x<=927&&y>=1217&&y<=1221&&z>0&&z<5;
  if(back&&(wall||stair)){
    stairs(x<925?'Follow the wall east to the stairs.':
      'Keep to the west edge of the stairs. Walk north down to the hall.');
    // The usual two-tile arrival radius stops on the second tread.
    // Reach the passage floor so the journal can choose the next turn.
    step.approach={...step.point,z:0,range:0,passage:true};
    return;
  }
  if(!back&&wall)return cell(x>895?'Follow the wall west to the prison tower.':
    'Face south at the barred door. Press E. '+step.topic);
  if(!back&&x>=887&&x<=895&&y>=1160&&y<1216&&z>=5&&z<=6)
    return cell('Follow the wall south to the prison tower.');
  if(stair)return stairs('Climb the stairs facing south. Turn west at the top.');
  if(z!==0&&!(z===1&&y>=1132&&y<=1152&&x>=925&&x<=945))return;

  const open=(x,y)=>objects.some(o=>o.x===x&&o.y===y&&o.z===0&&o.frame===1&&(o.shape===828||o.shape===845));
  const west=open(896,1140),south=open(896,1207),shortcut=open(926,1215);
  // Wall group 10 opens both the stair passage and the shortcut into
  // the central hall. A return trip needn't retrace the whole passage.
  if(y>=1216&&y<=1221&&x>=897&&x<=927){
    if(back&&x>=917){
      if(!shortcut)return direct(918,1216,'Stair passage lever','Use the lever west of the stairs to open the way north.');
      return direct(925,1213,'Castle hall','Walk north from the west edge of the stairs into the hall.');
    }
    if(back)return direct(898,1214,'Passage bend',south?'Follow the passage west, then turn north at its end.':
      'Use the lever at the west end, then turn north.');
    if(x<916&&!open(916,1219))return direct(911,1216,'Stair passage lever',
      'Go east to the second lever. Face north and press E to open the stair passage.');
    return stairs(x<925?'Continue east past the levers to the stairs.':
      'Climb the stairs facing south. Turn west at the top.');
  }
  // Wall group 13. Pass north of the rotated panel in the west passage.
  if(x>=897&&x<=900&&y>=1204&&y<=1215&&south)
    return back?direct(892,1206,'West passage','Turn west through the opening, then north along the passage.'):
      direct(898,1218,'South passage','Go south through the narrow opening, then turn east.');
  if(x>=890&&x<=896&&y>=1137&&y<=1214){
    if(back){
      if(y>1142)return direct(892,1138,'West passage','Follow the passage north, keeping to the left.');
      if(!west)return direct(890,1142,'North lever','Use the northernmost lever to reopen the west chamber.');
      return direct(900,1139,'West chamber','Go east through the opening at the north end of the passage.');
    }
    if(south&&y>=1200)return direct(899,1206,'Passage bend',
      'Pass just north of the swinging wall. Turn east through the opening, then south.');
    // Keep both legs inside the loaded corridor. A long-distance road
    // search can't see the secret panels and may double back outdoors.
    if(y<1171)return direct(893,1173,'West corridor','Follow the passage south to the last lever.');
    return direct(890,1209,'South lever',y<1203?'Follow the passage south to the last lever.':
      'Face west and look down. Press E at the last lever.');
  }
  // In the public rooms the return follows Lord British’s live schedule.
  if(back)return;
  if(shortcut&&x>=922&&x<=944&&y>=1164&&y<=1215)
    return stairs('Walk south through the opening just west of the castle entrance.');
  if(x>=897&&x<=905&&y>=1130&&y<=1150&&west){
    // The same lever opens a second panel to the north. Line up with
    // the west opening first, even when the other doorway is vacant.
    const hint='Head west through the opening beside the lever, then turn south.';
    if(x>=900||y<1138||y>1140)return direct(897,1139,'West passage',hint);
    return direct(893,1139,'West opening',hint);
  }
  direct(900,1136,'West chamber',x>=897&&x<=903&&y>=1136&&y<=1150?
    'Look down in the north end of the room. Press E at the floor lever.':
    'From the throne room, go west through two doors. Look for a floor lever.');
}
