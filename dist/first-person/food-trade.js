// Food stalls, bakeries and inns share the same purchase flow (08f8).
// "Buy", "food" and "How many?" are also common outside those shops.
const goods=new Set([
  'ale','beef','bread','cake','cheese','dried meat','fish','flounder','fowl','grapes',
  'ham','jerky','mead','meat on a spit','milk','mutton','mutton rations','pastry',
  'rolls','silverleaf','trout','wine'
]);
const unquote=text=>text.replace(/^["“]|["”]$/g,'').trim();

export function foodSale(engine,dialogue,text){
  const {face,lineId}=dialogue;
  const choices=engine.fpAnswers.map(word=>word.toLowerCase());
  // Lucy can pause for Continue on the same line that opens the number
  // field. Keep her quote across this page, with the same statement id.
  if(!choices.length)return foodOrder(dialogue,text);
  const menu=choices.length>=3&&choices.includes('nothing')&&choices.every(s=>s==='nothing'||goods.has(s));
  let item,price;
  if(!menu){
    if(choices.length!==2||!choices.includes('yes')||!choices.includes('no'))return;
    // 091b and 091c quote the actual price, including regional variation.
    const offer=unquote(text).match(/^(?:(.+?) sells?|to sell (.+?)) for (\d+) gold\b/i);
    if(!offer)return;
    item=offer[1]||offer[2];
    if(!goods.has(item.toLowerCase()))return;
    if(text.match(/\d+ gold\b/gi)?.length===1)price=Number(offer[3]);
  }
  return {face,lineId,item,price,gold:engine._u7_fp_party_count(644,-1,-1),food:engine._u7_fp_party_count(377,-1,-1)};
}

// Only the very next statement from this seller can use a quoted price.
export function foodOrder({foodOffer,face,lineId},question){
  if(!foodOffer?.item||foodOffer.face!==face||foodOffer.lineId+1!==lineId)return;
  if(/^(?:How many (?:sets )?(?:wouldst thou like|dost thou want(?: to purchase)?)|How much do ye want|To (?:want|request) how many)\?$/i.test(unquote(question)))return foodOffer;
}

export function foodSummary(sale,quantity){
  if(!sale)return '';
  const {gold,food,item,price}=sale;
  const party='Party · '+gold+' gold · '+food+' food';
  if(!item||!Number.isSafeInteger(price)||!Number.isSafeInteger(quantity)||quantity<1)return party;
  const cost=price*quantity;
  return party+'\n'+item+' · '+quantity+' × '+price+' = '+cost+' gold'+(cost>gold?' · Short by '+(cost-gold):'');
}
