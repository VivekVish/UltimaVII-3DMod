const ellen=[236,'Ellen',{x:1033,y:2216,name:'Trinsic Fellowship hall'}];
const son=[2,'Christopher’s son',{x:970,y:2135,name:'Christopher’s house'}];
const draxinusom=[180,'Draxinusom',{x:2068,y:2806,name:'Draxinusom in Terfin'}];
const teregus=[183,'Teregus',{x:2072,y:2768,name:'House of the Altars'}];
// Approach the foot of the stairs, not the ground beneath the upstairs chest.
const stairs={x:972,y:2139,name:'Christopher’s house'};

export const errandFlags=[0x238,0x239,0x23a];
export const errandTopics={
  inamo:{180:['job','Teregus','Inamo'],183:['name','Inamo','too late','murdered']},
  alibi:{236:['murder']},
  chest:{2:({has,asked})=>has(0x3e)?['gold','medallion','scroll'].filter(t=>!asked.includes(t)):['key']}
};

export function errandQuests(has,heard,add,step,pack,partyHas,nearby){
  // Wislem's Yes (0441:00e9) leaves no flag. Draxinusom can make
  // the request independently. 0238 precedes the choice of news.
  const accepted=heard(65,'To know you are reliable.');
  const requested=heard(180,'Teregus will be heartbroken');
  const family=has(0x239),news=has(0x238),told=has(0x23a);
  if(accepted||requested||told){
    const steps=[];
    if(accepted)steps.push(step('You promised Wislem to take word of Inamo’s death to Terfin.',true));
    if(requested)steps.push(step('Draxinusom asked you to tell Teregus that Inamo was murdered.',true));
    else if(family)steps.push(step('Draxinusom named Teregus as Inamo’s parent.',true));
    // 04b7 can offer Inamo as soon as Draxinusom has named the parent.
    // Only the final answer at 0202 records telling Teregus of the death.
    if(told)steps.push(step('Teregus heard what happened to Inamo.',true));
    else if(requested||family&&news)steps.push(step(
      'Ask Teregus his name, then tell him about Inamo’s death.',false,teregus[2],teregus));
    else steps.push(step(family?'Tell Draxinusom what happened to Inamo.':
      'Ask Draxinusom in Terfin about his job and find out who raised Inamo.',false,draxinusom[2],draxinusom));
    add('inamo','News of Inamo','Terfin',steps);
  }

  // 0410 names Ellen as a witness. Her introduction (0050) says nothing
  // about that night. She can give her account before Klog gives his.
  if(heard(16,'my wife Ellen will certainly verify')){
    const confirmed=heard(236,'I was home with Klog all night');
    add('alibi','Klog’s alibi','Trinsic',[
      step('Klog said he was home all night with Ellen.',true),
      step(confirmed?'Ellen confirmed that Klog was home with her.':
        'Ask Ellen where Klog was on the night of the murder.',confirmed,ellen[2],ellen)
    ]);
  }

  // 040c and 0885 refer us to Christopher’s son even if the key was
  // left behind. Only Spark's answer or unlocking the chest identifies it.
  const opened=has(0x3e);
  const known=opened||heard(2,'That looks like the key to Father')||
    heard(2,'Dost thou have the key to Father')||heard(2,'Thou shouldst try opening the chest');
  if(!known&&!has(0x48))return;
  const ask=text=>pack?.party?.has?.(2)?{...step(text,false),witness:2}:step(text,false,son[2],son);
  const steps=[];
  if(!known)steps.push(ask('Ask Christopher’s son what the key from the stables opens.'));
  else if(!opened){
    const missing=pack&&!partyHas(pack,641,-1,253);
    steps.push(missing?step('Find the key to Christopher’s chest. Check the stables in Trinsic.',false,
      {x:1069,y:2198,name:'Inside the stables'}):
      step('Use the key on the chest upstairs in Christopher’s house.',false,stairs));
  }else{
    // 0281:0093 records the unlock only. 0402:0656 requires all three
    // questions in one conversation, independently of reading the paper.
    steps.push(step('Unlocked Christopher’s chest.',true));
    const discussed=has(0x64),read=pack?.read?.(797,-1,5);
    if(read)steps.push(step('The scroll mentions payment for a delivery due that night.',true));
    else if(partyHas(pack,797,-1,5))steps.push(step('Read the scroll from the chest in your inventory (I).',false));
    else{
      const loose=nearby.find(o=>o.shape===797&&o.quality===5&&!o.actor&&!o.hidden&&!o.invisible);
      steps.push(loose?step('Pick up the scroll with R and read it.',false,{name:'Scroll',x:loose.x,y:loose.y}):
        step('Look for the scroll from Christopher’s upstairs chest and read it.',false,stairs));
    }
    if(discussed)steps.push(step('Discussed the scroll, medallion and gold with Spark.',true));
    else if(read)steps.push(ask('Ask Christopher’s son about the scroll, medallion and gold in one conversation.'));
  }
  add('chest',known?'Christopher’s chest':'The key from the stables','Trinsic',steps);
}
