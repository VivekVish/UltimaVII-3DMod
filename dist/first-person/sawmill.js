// The scenes are fixed floor pictures. Match the source footprint and
// frame so inspecting one cannot label another victim or a real corpse.
export function sawmillVictim(o){
  if(o?.shape!==867||o.actor||o.body||o.x!==1671||o.z!==0)return;
  if(o.frame===2&&o.y===477)return 'north';
  if(o.frame===1&&o.y===486)return 'south';
}

export function sawmillDetail(o,objects){
  const side=sawmillVictim(o);
  if(!side)return;
  const description=side==='north'?'A man in a purple sash.':'A woman in a blue skirt.';
  const dagger=objects.some(v=>v.shape===636&&v.x===1663&&v.y===479&&v.z===0&&!v.hidden&&!v.invisible);
  if(side==='north'&&dagger)return description+' A curved blade lies to the west.';
  const light=objects.some(v=>(v.shape===336||v.shape===338)&&v.frame===4&&v.x===1669&&v.y===480&&v.z===0&&!v.hidden&&!v.invisible);
  return description+(light?' A five-branched candelabra stands between the bodies.':'');
}
