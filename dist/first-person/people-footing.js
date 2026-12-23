function blend(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}

// Fit in bind space, before the leg weights and seat/kneel morphs are made.
// The original farmer's right shin crosses x=0. Recentring only the boot or
// choosing sides by the sign of x would leave half the shin on the other leg.
export function fitFooting(g, body, swap) {
  if (body !== 'smith' && body !== 'farmer') return;
  const p=g.attributes.position,smith=body==='smith';
  // Midpoints of the source sole bounds. A portrait farmer is cut from
  // two copies of the left side. The smith's whole stance is off-centre.
  const left=smith ? -.142 : -.260;
  const right=smith ? .346 : swap ? .260 : .114;
  const stance=.11+(smith ? .111 : .137); // gait's relaxed half-width
  const depth=smith ? -.006 : .025; // sole midpoints -.194 and 0
  // Blend across the gap between the shins rather than inside a boot.
  const middle=(left+right)/2,gap=smith ? .127 : .048;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(y>=-.29)continue;
    // Exclude the farmer's staff and the smith's tool. Fade through the
    // knee and hem to leave the belt, hands and outer clothing in place.
    if(smith ? x>.45 : x>.329&&z>.189)continue;
    const amount=blend(-.29,-.795,y);
    const side=blend(middle-gap,middle+gap,x);
    p.setX(i,x+amount*((-stance-left)*(1-side)+(stance-right)*side));
    p.setZ(i,z+amount*depth);
  }
}
