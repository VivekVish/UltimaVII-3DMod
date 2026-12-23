// Iron lift frames in the two opposed portals north of the hall. Both
// ends can change independently. Follow the leaf in the current survey,
// including all five intermediate lifts and the zero-height sill.
const {PI,sin,cos}=Math
const sides=[-1,1],iron=0x373639,steel=0x68646a,black=0x16161b
const copper=0x91532d,brass=0xc88c46

// These handles flank the moving partitions behind the cell lock.
// Use the very same mount for the mechanism and the interaction volume.
export function partitionSwitch({shape,x,y,z,frame}){
  if(shape!==788||z!==1)return false
  if(frame&2)return x===2771&&(y===2750||y===2768)||x===2787&&(y===2750||y===2769)||
    x===2801&&(y===2743||y===2775)||x===2785&&y===2727
  return x===2743&&y===2753||y===2755&&(x===2753||x===2766)||y===2771&&(x===2829||x===2832)
}
export const partitionHeight=1.15

// These switches share a tile with a solid cavern wall. The switch
// behind the walk-through wall at (949,872) stays in its secret room.
export function mountainSwitch({shape,x,y,z,frame}){
  if(shape!==788||frame<0||frame>3)return
  const east=!!(frame&2)
  const shared=east?
    x===869&&y===790&&z===0||x===946&&y===888&&z===1||x===771&&y===868&&z===2:
    x===934&&y===900&&z===1||x===761&&y===869&&z===2||x===898&&y===948&&z===1
  if(!shared)return
  // The bulge in rock 928 reaches farther into the passage than 924.
  const offset=x===946?1.256:1.066
  return {x:x+(east?offset:0),y:Math.max(1.16,z*.5+.25),z:y+(east?0:offset),east}
}

// The handle itself moves. The two studs mark its current throw,
// independently of the other handles operating the same partition.
export function switchMount(b,sign){
  const glow=sign>0?0x38c9b2:0xee7d2d
  b.box('forged',iron,0,.25,.433,.842,.842,.101)
  b.tower('brass',copper,0,.25,.456,1.04,.059,1.04,0,PI/2)
  b.ring('brass',brass,0,.25,.498,1.018,1.018,.316)
  b.tower('forged',black,0,.25,.507,.911,.042,.911,0,PI/2)
  for(let i=0;i<32;i++){
    const a=PI*i/16
    b.block('brass',i%4?copper:brass,.437*cos(a),.25+.437*sin(a),.537,i%4?.042:.081,.022,.024,a)
  }
  for(const s of sides){
    for(const t of sides)b.tower('brass',copper,.366*s,.25+.366*t,.492,.066,.045,.066,0,PI/2)
    b.block('forged',iron,0,.25+s*.412,.529,.19,.19,.061,PI/4)
    b.block('brass',brass,0,.25+s*.412,.559,.148,.148,.026,PI/4)
    b.block('polished',black,0,.25+s*.412,.574,.117,.117,.022,PI/4)
    b.block(s===sign?'flame':'brass',s===sign?glow:copper,0,.25+s*.412,.59,.085,.085,.017,PI/4)
    b.box('forged',iron,s*.338,.25,.538,.067,.388,.058)
    for(const t of sides)b.tower('brass',brass,s*.338,.25+t*.146,.569,.049,.044,.049,0,PI/2)
  }
  b.panel('aura',glow,0,.25+sign*.412,.61,.34,.34)
}

function pulley(b,x,t,angle){
  const y=2.264
  b.tower('forged',iron,x,y,t*.62,.784,.18,.784,0,PI/2)
  b.cylinder('polished',black,x,y,t*.706,.621,.042,.621,0,PI/2)
  b.ring('brass',copper,x,y,t*.743,.563,.563,.335)
  for(let i=0;i<8;i++){
    const a=i*PI/4+angle
    b.block('brass',brass,x+.278*cos(a),y+.278*sin(a),t*.746,.104,.064,.062,a)
    if(b.near&&i<4)b.block('forged',steel,x,y,t*.748,.46,.045,.043,a)
  }
  b.tower('brass',brass,x,y,t*.781,.217,.081,.217,0,PI/2)
  b.tower('forged',iron,x,y,t*.834,.099,.035,.099,0,PI/2)
}

function lantern(b,x,t){
  const z=t*.71
  b.box('forged',iron,x,1.646,t*.513,.273,.625,.145)
  for(const h of [1.465,1.821]){
    b.block('forged',iron,x,h,t*.595,.135,.085,.311)
    b.tower('brass',copper,x,h,z,.294,.073,.294)
    b.tower('brass',brass,x,h+.011,z,.303,.018,.303)
  }
  b.spire('forged',iron,x,1.929,z,.329,.159,.329)
  b.fire('flame',0xff892c,x,1.488,z,2.171,1.442,2.171)
  b.fire('flame',0xffefae,x,1.49,z,1.527,1.154,1.527)
  for(const s of sides)for(const d of sides)
    b.block('forged',iron,x+s*.088,1.65,z+d*.081,.023,.314,.023)
  b.panel('aura',0xffb04d,x,1.646,t*.836,1.332,1.482,1,0,0,t<0?PI:0)
}

export function pressureFrame(b,o,lights,rows){
  if(o.x!==2665||(o.y!==2721&&o.y!==2734)||o.z!==0||o.actor||
    (o.shape!==876&&o.shape!==935))return
  // The adjacent stone piers begin two tiles from centre. Keep the
  // entire opening clear below the head beam when the leaf has sunk.
  b.box('forged',iron,0,2.718,0,5.882,.37,1.154)
  // The two jambs leave the field of view at close range. Carry their
  // light into the soffit, high enough to clear the fully raised cap.
  const glow=rows?0xd9501a:0x36bfa6
  b.tower('brass',copper,0,2.524,0,.431,.021,.431)
  b.tower('polished',black,0,2.514,0,.342,.013,.342)
  b.block('flame',glow,0,2.506,0,.156,.007,.156,0,0,PI/4)
  for(const s of sides){
    b.block('brass',copper,1.08*s,2.526,0,1.768,.019,.096)
    b.block('flame',glow,1.08*s,2.515,0,1.732,.009,.019)
  }
  // The cave rises above the beam. Tie the two capstans up into the
  // rock with a wrought grille, keeping the far vault visible.
  for(let i=-5;i<=5;i++){
    const x=i*.358
    b.tower('forged',iron,x,4.288,0,.106,2.833,.106)
    b.tower('brass',copper,x,2.956,0,.151,.142,.151)
    b.block('forged',steel,x,3.372,0,.193,.193,.129,PI/4)
  }
  b.block('forged',iron,0,3.372,0,4.311,.053,.079)
  for(const t of sides){
    b.block('brass',copper,0,2.56,t*.583,4.456,.045,.045)
    b.block('forged',steel,0,2.831,t*.583,4.456,.064,.054)
    for(let i=-4;i<=4;i++)
      b.tower('brass',brass,i*.408,2.699,t*.609,.071,.073,.071,0,PI/2)
  }
  for(const s of sides){
    const x=s*2.462
    b.shade(x,0,0,1.313,2.112)
    b.box('forged',iron,x,1.355,0,.881,2.709,1.129)
    b.box('forged',steel,x,.166,0,.905,.332,1.412)
    b.block('brass',copper,x,.31,0,.917,.062,1.425)
    for(const t of sides){
      pulley(b,x,t,s*rows*.518)
      b.block('polished',black,x,1.136,t*.579,.561,1.595,.075)
      for(const d of sides){
        b.cylinder('brass',copper,x+d*.249,1.137,t*.645,.072,1.608,.072)
        for(const h of [.414,1.899])
          b.tower('brass',brass,x+d*.249,h,t*.645,.111,.125,.111)
      }
      for(let i=0;i<5;i++){
        const h=.621+i*.252
        b.block('forged',steel,x,h,t*.626,.345,.042,.061)
        b.block('brass',copper,x,h,t*.643,.151,.151,.044,PI/4)
        b.block('polished',black,x,h,t*.664,.124,.124,.022,PI/4)
        // The inlaid stones kindle in sequence as the plate rises.
        if(i<rows||!rows)
          b.block('flame',glow,x,h,t*.676,.094,.094,.009,PI/4)
      }
      const h=.493+rows*.252
      b.box('brass',brass,x,h,t*.687,.631,.067,.103)
      b.tower('forged',iron,x,h,t*.739,.11,.057,.11,0,PI/2)
      lantern(b,s*3.352,t)
      lights.push(b.point(s*3.146,1.643,t*1.186))
    }
  }
}
