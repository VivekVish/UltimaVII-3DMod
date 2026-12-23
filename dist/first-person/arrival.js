// A contact can take another step while the camera settles. Keep E on
// the person briefly, even if a bottle or table moves under the reticle.
// Mouse look, movement, a fresh command or a door gives control back.
export function arrivalAction(person,hover,spot,reachable){
  if(!person||person.hostile||person.hp<=0||person.asleep||person.party||
    hover?.door||hover?.hostile||hover?.locked)return;
  if(spot&&Math.abs(spot.x-50)<25&&Math.abs(spot.y-50)<33&&reachable)return 'talk';
  // Non-human and puzzle contacts can have a special interaction, such
  // as using the whistle. Only offer to follow an ordinary townsperson.
  if(person.npc>0&&person.npc<256&&person.shape!==534&&(!hover?.actor||hover.party))return 'follow';
}

// 04f6:0248 offers this branch only once. Names and replies still come
// verbatim from the script. Never reveal the location in advance.
export function lastDirections(face,topics){
  if(face!==246||!topics.includes('bye'))return;
  if(topics.includes('Tortured One'))return 'Tortured One';
  if(topics.includes('abode'))return 'abode';
}
