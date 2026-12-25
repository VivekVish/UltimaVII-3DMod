// Only the affirmative replies in 043c, 043d and 0443 set these flags.
export const jobFlags=[0xce,0xcf,0x72];
export const jobTopics={
  pumpkins:{60:['pumpkins']},
  eggs:{61:['picked eggs']},
  mutton:{172:['job','slaughterhouse','buy meat','mutton'],67:['mutton']}
};
const brownie=[60,'Brownie',{x:1094,y:1248,name:'Brownie’s farm'}];
const mack=[61,'Mack',{x:1133,y:1307,name:'Mack’s farm'}];
const boots=[67,'Boots',{x:968,y:1143,name:'Castle kitchen'}];
const butcher=[172,'Morfin',{x:922,y:1815,name:'Paws slaughterhouse'}];

// 0854 announces the trade before trying to give the party gold.
// Match a failed payment only to the offer immediately preceding it.
function paidForMutton(talks){
  return talks.some(({lines})=>lines.some((line,i)=>{
    if(line.reply||line.face!==67||!line.text.includes('Excellent! I accept the trade'))return false;
    const next=lines[i+1];
    return next?.face!==67||next.reply||!next.text.includes('Thou cannot possibly carry this much gold!');
  }));
}

export function jobQuests(has,heard,add,step,talks,pack,partyHas){
  const holds=frame=>partyHas(pack,377,frame);
  const visit=(text,who)=>step(text,false,who[2],who);
  // 0857 and 08b8 invite the worker back only after paying and taking
  // the produce. The first payment closes the entry even on repeat jobs.
  const paid=who=>heard(who[0],'Come back and work for me at any time!');
  if(has(0xce)){
    const lead=paid(brownie)?step('Brownie paid you for the pumpkins.',true):
      holds(20)||holds(21)?visit('Bring the pumpkins to Brownie and ask about “pumpkins”.',brownie):
      step('Take pumpkins with R from the piles at the north end of Brownie’s field.',false,
        {x:1087,y:1183,name:'Pumpkin piles'});
    add('pumpkins','Brownie’s harvest','Britain',[step('Brownie offered one gold per pumpkin.',true),lead]);
  }
  if(has(0xcf)){
    const lead=paid(mack)?step('Mack paid you for the eggs.',true):
      holds(24)?visit('Return to Mack and choose “picked eggs”.',mack):
      step('Check the chicken coops behind Mack’s house with E. Take eggs with R.',false,
        {x:1174,y:1385,name:'Chicken coops'});
    add('eggs','Eggs for Mack','Britain',[step('Mack offered one gold per egg.',true),lead]);
  }
  if(has(0x72)){
    const lead=paidForMutton(talks)?step('Boots paid you for the mutton.',true):
      holds(8)?visit('Take the mutton to Boots in the castle kitchen. Choose “mutton”.',boots):
      visit('Get mutton from the slaughterhouse in Paws. Ask the butcher about his job.',butcher);
    add('mutton','Mutton for Boots','Castle Britannia',[step('Boots offered five gold per portion of mutton.',true),lead]);
  }
}
