// Daytime fallback positions. A tracked conversation follows the actual
// speaker when the game can locate them, including during the lunch shift.
const james=[46,'James',{x:811,y:1383,name:'Wayfarers Inn'}];
const cynthia=[42,'Cynthia',{x:970,y:1284,name:'Royal Mint'}];
const charles=[73,'Charles',{x:912,y:1165,name:'Castle Britannia'}];
const jeanette=[47,'Jeanette',{x:914,y:1367,name:'Blue Boar'}];
const willy=[52,'Willy',{x:871,y:1413,name:'Bakery'}];
const gaye=[53,'Gaye',{x:884,y:1430,name:'Clothier'}];
const heather=[77,'Lord Heather',{x:1625,y:1283,name:'Cove'}];
const miranda=[70,'Miranda',{x:969,y:1192,name:'Castle Britannia'}];
const patterson=[43,'Patterson',{x:970,y:1297,name:'Britain town hall'}];
const billReceipt='It looks in order! We thank thee';
export const juliusReceipt='a hero! He was not a vagabond';

// 0446 still offers "signed" after taking the paper. 044b pays for
// the same news again. Only retire a topic when this save contains the
// recipient's acknowledgement. Keep the engine's original answer indices.
export function completedTopic(face,answers,talks){
  if(answers.length<2||face!==70&&face!==75)return -1;
  const index=answers.indexOf(face===70?'signed':'News of your father');
  const receipt=face===70?billReceipt:juliusReceipt;
  return index!==-1&&talks.some(t=>t.lines.some(l=>l.face===face&&!l.reply&&l.text.includes(receipt)))?index:-1;
}

export function britainQuests(has,heard,add,step){
  // Three independent leads. 042b can also acknowledge an eyewitness
  // without any gossip, and sets neither of the two gossip flags then.
  const secret=heard(60,'Patterson does little to hide his secret');
  const judith=has(0x81),candice=has(0x80),admitted=heard(43,'Please do not tell Judith');
  if(secret||judith||candice||admitted){
    const steps=[];
    if(secret)steps.push(step('Brownie suggested keeping an eye on Patterson.',true));
    if(judith)steps.push(step(heard(40,'he has to work late')?
      'Judith says Patterson sometimes stays out until dawn.':'Judith wonders why her husband spends so little time at home.',true));
    if(candice)steps.push(step('Candice let slip that her secret involves the mayor.',true));
    if(admitted)steps.push(step('Patterson admitted the affair and asked you to keep it from Judith.',true));
    else{
      const denied=candice&&heard(43,'Why, she is a friend!');
      const watch=heard(1,'see where he goes after The Fellowship meeting tonight');
      if(denied)steps.push(step('Patterson says Candice is a friend.',true));
      if(watch)steps.push(step('Iolo suggested watching Patterson after the Fellowship meeting.',true));
      const text=candice&&!denied?'Ask Patterson about Candice.':
        watch?'Follow Patterson after the evening meeting and speak to him if he has company.':
        judith||denied?'Find out where Patterson goes at night.':
        'Keep an eye on Patterson and see where he goes.';
      steps.push(step(text,false,patterson[2],patterson));
    }
    add('patterson','Patterson’s secret','Britain',steps);
  }
  // 0446 asks for the very same paper after 044d records the signature.
  // Asking to see it can still be followed by a missing-document response.
  if(has(0x6a)){
    const signed=has(0xde),returned=signed&&heard(70,billReceipt);
    const steps=[step(signed?'Lord Heather signed the bill.':
      'Take Miranda’s bill to Lord Heather in Cove for his signature.',signed,heather[2],heather)];
    if(signed)steps.push(step(returned?'Miranda accepted the signed bill.':
      'Return the signed bill to Miranda at the castle.',returned,miranda[2],miranda));
    add('bill','The Lock Lake bill','Britain',steps);
  }
  // 042e sets af at the introduction, even if James never mentions his
  // marriage. 042a sets 92 when Cynthia entrusts her message to the party.
  // Only the recorded response proves that he heard it.
  const message=has(0x92);
  if(message||heard(46,'I cannot be a good husband for her')){
    const delivered=message&&heard(46,'who wants to be a pirate anyway');
    const steps=[step(message?'Cynthia asked you to give James a message.':
      'Ask Cynthia about James.',message,cynthia[2],cynthia)];
    if(message)steps.push(step(delivered?'James heard Cynthia’s message.':
      'Tell James what Cynthia said.',delivered,james[2],james));
    add('james','James and Cynthia','Britain',steps);
  }

  // 0449 and 042f. Lucy can speak up or the Avatar can make the correction.
  // Either way the change of heart precedes the report back to Charles.
  if(has(0x7b)){
    const changed=has(0x7e),told=changed&&heard(73,'giving me this hopeful news');
    const steps=[step(changed?'Jeanette reconsidered what she knew about Charles.':
      has(0x7d)?'Ask Jeanette who else she loves.':'Ask Jeanette about Charles at the Blue Boar.',
      changed,jeanette[2],jeanette)];
    if(changed)steps.push(step(told?'Charles heard the good news.':
      'Tell Charles what Jeanette said.',told,charles[2],charles));
    add('charles','Charles and Jeanette','Britain',steps);
  }

  // A separate lead. Neither speaker promises that a courtship will follow.
  const baker=heard(52,'I cannot see myself with a tavern wench');
  if(baker||heard(47,'Willy the Baker!')){
    const steps=[step(baker?'Willy does not share Jeanette’s feelings.':
      'Ask Willy the baker about Jeanette.',baker,willy[2],willy)];
    if(heard(52,'who runs the costume shoppe, is of more interest to me')){
      const answered=heard(53,'I have not made up my mind about that yet');
      steps.push(step(answered?'Gaye is still undecided about Willy.':
        'Ask Gaye how she feels about Willy.',answered,gaye[2],gaye));
    }
    add('willy','The baker’s heart','Britain',steps);
  }

  // 0947 pays for whole groups of five but claims all qualifying loaves,
  // including loose ones nearby. It remains possible to work another shift.
  if(has(0xcb)){
    // The closing invitation also appears after a flour sale.
    const paid=heard(52,'I shall take the loaves from thee now!');
    const steps=[step('Willy pays five gold for every five loaves. He takes extras nearby too.',true)];
    if(!paid)steps.push(step('With supplies in your pack, press U at the worktable and on the flour. Take the wet dough with R and press U at the hearth.',true));
    steps.push(step(paid?'Willy paid the baking wages. You can work for him again.':
      'Bake five loaves and tell Willy you made bread.',paid,willy[2],willy));
    add('bread','Work at the bakery','Britain',steps);
  }
}

export function pattersonArrival(step,at){
  if(!Number.isInteger(at.hour)||!at.objects?.some(o=>o.npc===43))return;
  if(at.hour>=21&&Math.abs(at.x-823)<24&&Math.abs(at.y-1325)<24)
    step.localHint='The meeting ends at midnight. Press K to wait, then follow Patterson.';
  else if(at.hour<3)step.localHint='Follow Patterson. Speak to him when he stops.';
  else if(at.objects.some(o=>o.npc===43&&o.asleep))step.localHint='Patterson is asleep. Press K to wait.';
}
