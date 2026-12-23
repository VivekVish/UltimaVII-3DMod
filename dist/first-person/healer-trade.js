// Use the healer's live quote. Fees vary by treatment, and the offer
// earned through Aimi is spent even if the player declines the service.
export function healerQuote(engine,face,text){
  if(face!==108)return;
  const choices=engine.fpAnswers;
  const deciding=choices.includes('Yes')&&choices.includes('No');
  const price=deciding&&text.match(/I must charge thee (\d+) gold\b/i);
  if(price){
    const cost=Number(price[1]),gold=engine._u7_fp_party_count(644,-1,-1);
    return 'Party has '+gold+' gold · '+(cost>gold?'Short by '+(cost-gold):(gold-cost)+' left after treatment');
  }
  if((choices.includes('heal')||deciding&&text.includes('Dost thou want mine aid?'))&&engine._u7_fp_flag(0x139))
    return 'Half-price treatment available · Declining aid uses the offer.';
}
