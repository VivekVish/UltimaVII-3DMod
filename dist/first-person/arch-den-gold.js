// Low stacks leave the surrounding paint visible. The centre die is
// stamped with a four-pointed star. Only the exposed faces need relief.
function stacks(o){
  const count=Math.max(1,Math.min(60,o.quantity||1));
  const piles=Math.ceil(count/12);
  const places=[[[0,0]],[[-.128,0],[.128,.035]],
    [[-.128,-.11],[.128,-.1],[0,.12]],
    [[-.13,-.13],[.13,-.13],[-.13,.13],[.13,.13]],
    [[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18],[0,0]]][piles-1];
  return {count,piles,places,width:piles===1?.292:.232};
}

// The usual half-lift item box catches rays above a short bet when
// aiming at a visible square in the row behind it.
export function tableGoldBounds(o){
  const {count,piles,places,width}=stacks(o);
  const span=axis=>width+.01+2*Math.max(...places.map(p=>Math.abs(p[axis])));
  return {width:span(0),depth:span(1),height:.026+Math.ceil(count/piles)*.031};
}

export function tableGold(b,o){
  const {count,piles,places,width}=stacks(o);
  b.origin(o.x,1.005,o.y);
  for(let i=0;i<piles;i++){
    const n=Math.ceil((count-i)/piles),[x,z]=places[i],top=n*.031;
    b.cylinder('brass',0x955015,x,top/2,z,width*.97,top,width*.97);
    for(let j=0;j<n;j++){
      b.cylinder('brass',j%3===0?0xf6b32e:0xffca52,x+.004*Math.sin(j*2),.016+j*.031,z,
        width,.023,width,0,0,j*.38);
    }
    b.cylinder('brass',0xffdb65,x,top,z,width,.008,width);
    b.cylinder('brass',0xbc741f,x,top+.004,z,width*.83,.006,width*.83);
    for(const angle of [.16,Math.PI/2+.16]){
      b.box('brass',0xffe799,x,top+.01,z,width*.63,.009,width*.112,0,0,angle);
    }
    b.cylinder('brass',0xffffa8,x,top+.015,z,width*.19,.01,width*.19);
  }
}
