import * as T from './lib/three.module.min.js'

// The searchable remains on sheet 507 are ordinary containers. They
// never receive the engine's "body" flag. Keep each arrangement on the
// container's own lift, including when it is picked up and set down again.
const half=Math.PI/2, sides=[-1,1]
const bone=0xc5b295, ivory=0xe3d7bd, worn=0x98846a, hollow=0x241a15
const rib=new T.TorusGeometry(1,.087,5,18,Math.PI*1.81)
rib.rotateZ(-half+.095*Math.PI)
rib.rotateY(half)

// Coordinates run from the feet to the skull along the long side of the
// footprint. Paired shafts share joints, even when the limbs are folded.
function shaft(b,a,c,d,tint=bone){
  const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
  b.tower('iron',tint,a[0]+x/2,a[1]+y/2,a[2]+z/2,d,Math.hypot(x,y,z),d,
    Math.atan2(-Math.hypot(x,z),y),0,Math.atan2(-z,x))
  if(b.near&&d>.019)for(const p of [a,c])b.rock('iron',tint,...p,d*1.62,d*1.36,d*1.44)
}

function skull(b,x,z,tilt,tint){
  const face=(color,u,v,w,...scale)=>{
    const c=Math.cos(tilt),s=Math.sin(tilt)
    b.ball('iron',color,x+u,.142+v*c-w*s,z+v*s+w*c,...scale,0,tilt)
  }
  face(tint,.028,0,0,.239,.252,.224)
  face(tint,-.056,.039,0,.163,.173,.199)
  face(worn,-.115,.057,0,.095,.092,.132)
  for(const s of sides){
    face(hollow,-.032,.105,.047*s,.082,.056,.074)
    if(!b.near)continue
    face(ivory,.009,.117,.047*s,.028,.029,.096)
    face(tint,-.071,.087,.078*s,.057,.036,.056)
    face(hollow,-.084,.114,.011*s,.037,.027,.017)
    face(tint,-.128,.007,.057*s,.057,.115,.027)
  }
  if(b.near)for(let j=-3;j<=3;j++){
    if(j!==-2)face(ivory,-.132,.109-j*j*.001,j*.014,.024,.025,.013)
    face(tint,-.157,.09-j*j*.001,j*.014,.021,.026,.013)
  }
  b.shade(x,0,z,.444,.384)
}

function torso(b,f,clothed,tint){
  const metal=f===3
  shaft(b,[-.008,.071,0],[.61,.077,0],.049,tint)
  if(b.near)for(let i=0;i<4;i++)b.rock('iron',tint,.051+i*.035,.082,0,.043,.066,.087,.103*i)
  const count=b.near?8:4
  const hoop=b.primitive(rib)
  for(let i=0;i<count;i++){
    const t=i/(count-1),x=.186+t*.321,r=.132+.047*Math.sin(t*3.76)
    hoop('iron',tint,x,.135,0,r,.106,r,.07-.13*t)
    if(b.near)b.rock('iron',tint,x,.065,0,.057,.092,.099)
  }
  shaft(b,[.255,.246,0],[.551,.232,0],.038,tint)
  if(clothed||metal){
    const finish=metal?'forged':'linen',color=metal?0x7e8386:0x9c6a32
    b.ball(finish,color,.23,.137,0,.668,.246,.412)
    b.cylinder(finish,color,.047,.124,0,.209,.311,.368,half)
    b.cylinder(metal?'iron':'linen',metal?0x393937:0xa02e21,.055,.124,0,.23,.067,.389,half)
    b.block('brass',0xe4b364,.055,.241,.032,.047,.015,.056)
    if(metal)for(const s of sides){
      b.ball('forged',0x999ca7,.46,.114,s*.214,.243,.172,.211)
      b.ring('iron',0x444447,.463,.094,s*.214,.251,.224,.125,0,half)
      if(b.near)for(let i=0;i<3;i++)b.ball('brass',0xb9a378,.387+i*.06,.184,s*.226,.019,.019,.019)
    }
    if(metal&&b.near)for(let i=0;i<3;i++)
      b.cylinder('forged',i===0?0x505057:0x676568,.14+i*.036,.132,0,.249,.035,.41,half)
  }
  b.shade(.304,0,0,.893,.615)
}

function legs(b,f,tint){
  const bent=f===1||f===4||f===6
  b.rock('iron',tint,-.013,.081,0,.118,.113,.212)
  for(const s of sides){
    const hip=[-.014,.087,s*.094]
    const knee=[bent?-.338:-.47,bent?.214:.075,s*.123+(bent?-.278:.102)]
    const ankle=[bent?-.618:-.895,.048,s*.175+(bent?.05:-.047)]
    b.ring('iron',tint,-.031,.086,s*.084,.142,.117,.236,0,half+s*.31)
    b.rock('iron',tint,.019,.114,s*.119,.16,.128,.133,s*.26)
    shaft(b,hip,knee,.058,tint)
    shaft(b,knee,ankle,.042,tint)
    if(b.near)shaft(b,[knee[0],knee[1],knee[2]+s*.042],
      [ankle[0],ankle[1],ankle[2]+s*.032],.018,tint)
    const toe=[ankle[0]-.075,.051,ankle[2]+s*.153]
    shaft(b,ankle,toe,.044,tint)
    b.shade(ankle[0]+.016,0,ankle[2],.384,.348)
    if(b.near)for(let i=0;i<4;i++)shaft(b,[toe[0]+(i-2)*.021,.037,toe[2]],
      [toe[0]+(i-3)*.024,.027,toe[2]+s*(.064-.006*i)],.013,tint)
  }
  b.shade(-.132,0,0,.666,.528)
}

function arm(b,s,f,tint){
  const raised=(s<0)===(f===1||f===7),bent=f===4||f===0
  const joint=[.477,.117,s*.161],elbow=[.233,.061,s*(bent?.286:.399)]
  const hand=raised?[.458,.048,s*.545]:[-.048,.061,s*.311]
  shaft(b,joint,elbow,.038,tint)
  shaft(b,elbow,hand,.028,tint)
  if(!b.near)return
  shaft(b,[elbow[0],.074,elbow[2]+s*.032],[hand[0],.044,hand[2]+s*.024],.017,tint)
  for(let i=-2;i<=2;i++){
    const x=hand[0]+(raised?1:-1)*(.159-i*i*.013)
    shaft(b,[hand[0],.053,hand[2]+i*.011],[x,.021,hand[2]+i*.026+s*.044],.012,tint)
  }
}

export function containerProp(b,o){
  if(o.actor)return false
  // All eight 844 frames are empty. The living serpent uses the actor rig.
  if(o.shape===844)return true
  if(o.shape!==507)return false
  const f=o.frame&31
  // 0–5 are whole or armoured remains. 6 and 8 are legs, 7 is a torn
  // upper body, 9 a loose skull and a bloodied length of spine.
  const tint=f===0?0x756253:f===3?0x969c9b:f===4?ivory:bone
  if(f!==3&&f!==7&&f!==9)legs(b,f,tint)
  if(f!==6&&f!==8){
    if(f===9){
      b.puddle('iron',0x561c14,-.16,.006,.069,.311,.164,1,0,-half,.32)
      for(let i=0;i<7;i++){
        const x=.198-i*.066,z=.096*Math.sin(i*.54),color=i>4?0x8a5340:bone
        b.cylinder('iron',color,x,.051,z,.079,.064,.089,half)
        b.cylinder('iron',worn,x+.027,.051,z,.093,.012,.095,half)
        for(const s of sides)b.rock('iron',color,x-.012,.064,z+s*.046,.048,.041,.068,.102*i)
      }
      b.shade(0,0,0,.626,.36)
    }else{
      torso(b,f,f===2||f===5,tint)
      for(const side of sides)arm(b,side,f,tint)
    }
    if(f!==3)skull(b,f===9?.365:.687,f===9?.02:0,f===2||f===7?-.74:.427,tint)
  }
  return true
}
