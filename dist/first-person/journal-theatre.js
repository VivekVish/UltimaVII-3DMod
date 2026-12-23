const gaye=[53,'Gaye',{x:884,y:1430,name:'Clothier'}];
const raymundo=[27,'Raymundo',{x:811,y:1288,name:'Royal Theatre'}];

export function theatreQuest(has,heard,add,step,packOf,partyHas){
  const bought=has(0x68);
  if(!bought&&!has(0x67))return;
  const steps=[];
  if(!bought){
    const price=heard(53,'They cost thirty gold coins')?' for 30 gold':'';
    steps.push(step(`Buy an Avatar costume from Gaye${price}.`,false,gaye[2],gaye));
  }else{
    steps.push(step('Bought an Avatar costume from Gaye.',true));
    // 08d1 rewards each performance. It never sets a completion flag.
    if(heard(27,'We shall be in touch')){
      steps.push(step('Auditioned for Raymundo at the Royal Theatre.',true));
    }else if(packOf&&!partyHas(packOf,838)){
      steps.push(step('Retrieve the Avatar costume or buy another from Gaye.',false,gaye[2],gaye));
    }else{
      // A companion may hold the costume, but 041b:019d checks the Avatar alone.
      steps.push(step('Keep the costume in the Avatar’s own pack. Audition for Raymundo during rehearsals.',false,raymundo[2],raymundo));
    }
  }
  add('theatre','The Trials of the Avatar','Britain',steps);
}
