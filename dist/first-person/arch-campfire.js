// The field keeps its footprint when the fire burns out. The logs and
// stone ring are static, the live flames and light follow hearthFire.
const {cos,sin,PI}=Math
const cobbles=[0x81756b,0x9e8b77,0x7b7471,0x90837c,0x756457,0x958879,0x675f5e]
const embers=[0x651005,0x9a2307,0xdc5009,0xa73306]
const ash=[0x423b3a,0x726867,0x292425,0x988b81,0x322d2b]

function log(b,lit,x,y,z,length,width,yaw,tilt){
  // Keep the cut ends, char and glowing cracks on the same grain axis.
  const dx=cos(yaw)*cos(tilt),dy=sin(tilt),dz=-sin(yaw)*cos(tilt)
  function segment(finish,tint,t,w,h){
    b.tower(finish,tint,x+dx*t,y+dy*t,z+dz*t,w,h,w,tilt-PI/2,0,yaw)
  }
  segment('wood',lit?0x683e27:0x3a302b,0,width,length)
  if(!b.near)return
  for(const s of [-1,1]){
    segment('wood',lit?0xcb9559:0x99785c,s*length*.5,width*.81,.008)
    segment('wood',lit?0xa97041:0x715541,s*(length*.5+.004),width*.54,.005)
  }
  // Narrow seams of heat show through the cracked outer bark.
  if(lit)segment('flame',0xa22006,0,width*1.015,length*.54)
  let start=-.28
  for(let i=0;i<5;i++){
    const end=i===4?.28:(i-1.5)*.11+.024*sin(8*yaw+i*4)
    const gap=.008+.003*sin(i*8.6+yaw)
    const size=width*(1.07+.04*cos(i*6.74+yaw))
    segment('plaster',i%2?0x272325:0x423937,(start+end)*length*.5,size,(end-start-gap)*length)
    start=end
  }
}

export function campfire(b,o){
  const lit=!!(o.frame&31)
  b.shade(0,0,0,1.97,1.24)
  b.cylinder('plaster',0x362d29,0,.018,0,1.31,.036,.807)
  b.cylinder('plaster',lit?0x462e26:0x756a65,0,.038,0,1.08,.021,.653)
  // Lay the rocks tangent to an ellipse so the long sides enclose the
  // coals without pushing out into the neighbouring walkable tiles.
  const count=b.near?15:11
  for(let i=0;i<count;i++){
    const a=2*PI*i/count+.124,r=.98+.025*sin(i*4.36)
    const dx=.61*cos(a),dz=.37*sin(a),h=.176+.041*sin(i*5.26)
    const w=2*PI*Math.hypot(dx,dz)*1.1/count
    b.rock('plaster',cobbles[i%cobbles.length],r*.61*sin(a),h*.528,r*.37*cos(a),
      w,h,.204,.117*cos(i),.148*sin(i*2.54),Math.atan2(dz,dx))
  }
  const coals=b.near?28:9
  for(let i=0;i<coals;i++){
    const a=i*2.39996,r=Math.sqrt(i/coals),hot=lit&&i%3!==2
    const w=(b.near?.145:.254)*(1+.21*cos(i*8.45))
    const x=r*.477*sin(a),y=.067+.018*cos(i*5.41),z=r*.249*cos(a)
    b.rock(hot?'flame':'plaster',hot?embers[i%4]:ash[i%5],x,y,z,w,.077,w*.73,.16,.084,a)
    if(b.near&&hot)b.rock('plaster',ash[i%5],x+.013,y+.023,z,w*.78,.072,w*.57,.22,.094,a)
  }
  log(b,lit,-.029,.133,-.11,.918,.142,.125,-.046)
  log(b,lit,.012,.127,.118,1.012,.133,-.087,.025)
  log(b,lit,-.203,.246,.012,lit?.702:.587,.116,1.123,.041)
  log(b,lit,.231,.235,-.021,lit?.665:.566,.113,1.819,-.048)
  if(lit)log(b,true,.019,.361,-.027,.836,.149,-.211,-.048)
  return true
}
