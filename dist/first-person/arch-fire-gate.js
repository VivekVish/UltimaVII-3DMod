// These are fixed wreckage. Leave the two-tile breach between the
// south and east leaves clear, including at the base of the hinges.
const iron=0x464349,bronze=0x906233,gilt=0xd2a251
const timbers=[0x4f4441,0x382e2a,0x56453b,0x433936]
function wreckage(b,side,high){
  const heights=high?[2.32,2.05,2.18,1.57,1.69,1.2,1.26,.93]:
    [2.28,2.14,1.61,1.88,1.28,1.23,.7,.49]
  b.shade(0,0,0,2,.95)
  for(let i=0;i<8;i++){
    const x=side*(.865-i*.247),h=heights[i],p=.023*(i-4)
    b.box('boards',timbers[i%4],x,h/2,p,.24,h,.23,0,p)
    if(!b.near)continue
    // Alternating grain and uneven broken edges at the ends of the staves.
    for(let j=-1;j<=1;j++){
      const l=.12+.085*((i*7+j+2)%3)
      b.cone('wood',j?timbers[(i+1)%4]:0x9b7652,x+j*.066,h-.028,p*(1+h*.5),.088,l,.18,j*.2,p)
    }
  }
  for(const sign of [-1,1]){
    const z=sign*.18
    b.box('forged',iron,side*.855,1.18,z-.139,.235,2.36,.087,0,-.092)
    for(const y of [.29,1.49]){
      const top=y>1,span=top?1.04:1.73
      const slope=side*(top?.20:.064)
      const x=side*(.97-span*.5),zz=z+(top?-.081:-.016)
      b.box('forged',bronze,x,y,zz,span,.168,.085,slope,0,side*.087)
      b.block('brass',gilt,x,y+.048,zz+sign*.044,span,.023,.012,slope,0,side*.087)
      if(b.near)for(let j=0;j<(top?4:7);j++){
        const dx=side*(span*.5-.125-.245*j)
        b.cylinder('brass',gilt,x+dx,y+dx*slope,zz+sign*.052-dx*side*.087,.063,.04,.063,0,Math.PI/2)
      }
    }
    // The broken strap twists down from the second hinge.
    b.box('forged',bronze,-side*.3,1.24,z+.01,.566,.166,.077,side*.57,0,sign*side*.29)
    b.box('brass',gilt,-side*.54,.89,z*1.48,.453,.128,.067,side*1.43)
  }
}

function scatter(b,o){
  let seed=o.x*727+o.y*139+o.frame*631
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const chips=[0x695744,0x48423e,0x382c26,0x877564]
  for(let i=0;i<(b.near?8:2);i++){
    const x=rnd()*1.52-.76,z=rnd()*1.52-.76,size=(i? .028:.093)+rnd()*.115
    const wood=i%4===0
    if(size>.12)b.shade(x,0,z,size*2.28,size*1.9)
    if(wood)b.block('boards',timbers[i>>2],x,size*.2,z,size*2,.32*size,.64*size,.08,.12,rnd()*3)
    else b.rock('stone',chips[i%4],x,size*.18,z,size,size*.72,size*1.31,.36,.15,rnd()*3)
  }
}

export function fireGate(b,o){
  if(o.z||o.door||o.x<2189||o.x>2220||o.y<1521||o.y>1560)return false
  if(o.shape===224&&o.x<=2196&&o.y>=1543)scatter(b,o)
  else if(o.shape===208&&o.y===1545&&(o.x===2189||o.x===2191)||
          o.shape===211&&o.x===2195&&(o.y===1542||o.y===1544)||
          o.x===2219&&(o.shape===208&&o.y===1522||o.shape===211&&o.y===1524)){
    if(o.frame!==2&&o.frame!==3)return false
    wreckage(b,o.frame===2?-1:1,o.shape===211)
  }else return false
  return true
}
