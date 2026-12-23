// Both spans share a quality with their winch. The portcullis has a
// different one, even though its winch is only ten tiles farther north.
export const span=o=>!o.actor&&(o.shape===515||o.shape===870);
function linked(deck,winch){
  return winch.shape===950&&!winch.actor&&winch.quality!=null&&span(deck)&&deck.quality===winch.quality&&
    Math.max(Math.abs(deck.x-winch.x),Math.abs(deck.y-winch.y))<=15;
}
export function bridgeAction(o,objects){
  if(o?.shape!==950)return;
  const deck=objects.find(d=>linked(d,o));
  if(deck)return deck.shape===515?'Lower drawbridge':'Raise drawbridge';
}
export function deckHint(o,objects){
  if(!o||!span(o)||!objects.some(w=>linked(o,w)))return;
  return o.shape===515?'Drawbridge raised · Use the winch on the castle side':'Drawbridge lowered · Cross on foot';
}

// Only stop a surface route in the actual gateway or on the opposite
// landing if it needs the missing deck. Leave the other bank's winch
// out of reach and never invoke a mechanism on the player's behalf.
export function closedCrossings(objects){
  const closed=[];
  for(const o of objects)if(o.shape===515&&!o.actor){
    const winch=objects.find(w=>linked(o,w));
    if(winch)closed.push({deck:o,winch});
  }
  return closed;
}
export function crossingStop(closed,s,to){
  for(const {deck,winch} of closed){
    if(s.z!==deck.z||s.x<=deck.x-deck.w||s.x>deck.x)continue;
    if(s.y>=deck.y-5&&s.y<deck.y&&to.y>=deck.y+8){
      const dx=winch.x-(winch.w-1)/2-s.x,dy=winch.y-(winch.d-1)/2-s.y;
      return {message:'Drawbridge raised · Use the winch, then press P',
        turn:Math.atan2(dx,-dy),range:Math.hypot(dx,dy),winch:winch.id};
    }
    if(s.y>=deck.y+8&&s.y<=deck.y+10&&to.y<deck.y){
      // The approach road branches off along both banks. A destination
      // out to the side must still let the party follow the shore.
      const x=s.x+(to.x-s.x)*(s.y-deck.y)/(s.y-to.y);
      if(closed.some(c=>c.winch===winch&&x>=c.deck.x-c.deck.w+.5&&x<c.deck.x+.5))
        return {message:'Drawbridge raised · Winch on the castle side',turn:0,bank:true};
    }
  }
}
