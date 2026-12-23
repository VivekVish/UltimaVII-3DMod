const cubolt=[155,'Cubolt',{x:2734,y:1753,name:'Cubolt’s farm'}];
const morz=[158,'Morz',{x:2749,y:1749,name:'Moonglow fields'}];

export const morzFlags=[0x1d5,0x1d6,0x1d7];

export function morzQuest(has,heard,add,step,talks){
  const rebuffed=has(0x1d5),brother=has(0x1d6),asked=has(0x1d7);
  const worried=heard(155,'he is trying to get Morz to join');
  const unsure=heard(158,'I d-d-do not kn-kn-know what t-t-to d-d-do');
  // Cubolt checks the Avatar’s neck slot. A medallion in a pack or
  // worn by a companion is never grounds to redirect the player.
  const turnedAway=heard(155,'Thou, too, hast joined the evil organization');
  if(!asked&&!brother&&!rebuffed&&!worried&&!unsure&&!turnedAway)return;
  const visit=(text,person)=>step(text,false,person[2],person);
  const steps=[];
  if(unsure)steps.push(step('Morz is torn between his friends over joining the Fellowship.',true));
  if(brother)steps.push(step('Cubolt asked you to persuade his brother Tolemac to leave the Fellowship.',true));
  else if(worried)steps.push(step('Cubolt is worried that Tolemac is trying to recruit Morz.',true));
  // Asking Tolemac to reconvert permanently shuts off his conversation.
  // Record that choice without requiring it to settle Morz’s question.
  if(rebuffed)steps.push(step('Tolemac refused to leave the Fellowship and will no longer speak to you.',true));
  if(!asked){
    const text=turnedAway&&!worried?'Speak to Cubolt about his work without wearing the Fellowship medallion.':
      worried?'Ask Cubolt about Tolemac and whether he might reconsider.':
      'Ask Cubolt about his work and his brother Tolemac.';
    steps.push(visit(text,cubolt));
  }else{
    steps.push(step('Cubolt wants you to talk Morz out of joining the Fellowship.',true));
    // 049e awards experience without writing a decision flag. Cubolt
    // has no report topic and gives the same account before and after.
    if(heard(158,"suppose I won't"))steps.push(step('Morz decided against joining and thanked you for the advice.',true));
    else{
      const last=talks.findLast(t=>t.lines.some(l=>l.face===158&&!l.reply));
      const mocked=last?.lines.some(l=>l.face===158&&!l.reply&&l.text.includes('n-n-not f-f-funny'));
      steps.push(visit(mocked?
        'Speak to Morz again. Use Cubolt’s and Tolemac’s names without mimicking him.':
        'Ask Morz about his work, Cubolt, Tolemac and the Fellowship.',morz));
    }
  }
  add('morz',asked||worried||unsure?'Morz and the Fellowship':'A farmer in Moonglow','Moonglow',steps);
}
