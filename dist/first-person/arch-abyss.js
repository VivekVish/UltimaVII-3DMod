// The Black Gate dungeon has three moving systems. Read their current
// native frames on the same survey that rebuilds their collision boxes.
// A reload or a second pull can reverse the mechanism at any time.
import {prismLine as strut} from './arch-prisms.js'
import {throneProp} from './arch-thrones.js'
import {pressureFrame,partitionSwitch,partitionHeight,switchMount} from './arch-shutters.js'

const half=Math.PI/2,sides=[-1,1]
const {sin,cos}=Math
const iron=0x302d31,steel=0x686972,aged=0x83502d,brass=0xbd8547,gold=0xf2cd7c
const dark=0x171a21,oak=0x855036,leather=0x612a1c,amber=0xb75018,sea=0x289b9a

// UC 0832/0833 retract five lifts of riveted iron into the pavement.
// 935/936 have zero height. The same flanged sill survives the change
// of shape, leaving a low, visible record of the now-clear opening.
function shutter(b,rows){
  const top=.5*rows
  b.shade(0,0,0,4.82,1.46)
  b.block('forged',dark,0,.016,0,3.998,.032,.722)
  for(const s of sides){
    b.block('forged',steel,0,.033,s*.313,3.994,.034,.107)
    b.block('brass',aged,0,.052,s*.27,3.993,.009,.015)
    if(!rows)for(let j=0;j<3;j++)
      b.block('flame',0x225c57,s*(1.54+j*.122),.043,0,.047,.01,.241,0,0,half/3)
  }
  if(!rows){
    b.block('forged',steel,0,.034,0,2.893,.02,.31)
    for(let i=-7;i<=7;i++)b.block('iron',dark,i*.191,.044,0,.1,.005,.26)
    return
  }
  b.block('forged',iron,0,top*.5,0,3.981,top,.342)
  // The original frames show two wide inset leaves, a row of rivets
  // across the cap and a moving waist rail. Clip the lower leaf at floor.
  for(const drop of [0,1.17]){
    const high=top-.185-drop,low=Math.max(.033,high-1.024)
    if(high<=low)break
    const y=(high+low)*.5
    b.box('forged',steel,0,y,0,3.595,high-low,.404)
    for(const s of sides){
      for(const t of sides){
        const x=s*1.747,z=.208*t
        b.block('brass',aged,x,y,z,.024,high-low,.019)
        const d=Math.min(.297,(high-low)*.82)
        strut(b,'forged',iron,[x,high-d,z],[x-s*d,high,z],.055)
        if(high-low>.6)strut(b,'forged',iron,[x,low+d,z],[x-s*d,low,z],.055)
      }
    }
    b.box('forged',iron,0,high+.067,0,3.858,.139,.482)
    for(let i=-7;i<=7;i++)b.tower('brass',brass,.238*i,high+.067,0,.052,.516,.052,0,half)
  }
  for(const s of sides){
    b.box('forged',iron,s*1.875,top*.5,0,.235,top,.497)
    b.block('brass',aged,s*1.919,top*.5,0,.033,top,.504)
    if(b.near)for(let i=0;i<rows;i++){
      const y=top-.267-i*.5
      b.block('forged',steel,s*1.841,y,0,.135,.391,.523)
      for(const t of sides)b.tower('brass',brass,s*1.842,y+.126*t,0,.048,.549,.048,0,half)
    }
  }
  b.block('brass',brass,0,top-.033,0,3.972,.032,.516)
  if(rows<2)return
  const y=Math.max(.384,top-.701)
  for(const s of sides){
    // A riveted boss with a horizontal latch descends with the upper
    // plate. The lowest frame exposes just the sill and the cap.
    b.beam('forged',iron,0,y,s*.214,.512,.512,.103,half/2)
    b.tower('brass',brass,0,y,s*.274,.466,.051,.466,0,half)
    b.cylinder('polished',dark,0,y,s*.308,.357,.036,.357,0,half)
    b.block('flame',0x91280f,0,y,s*.33,.245,.038,.016)
    b.panel('aura',0xff7032,0,y,s*.349,.85,.674,1,0,0,s>0?0:Math.PI)
    for(let i=0;i<8;i++){
      const a=i*half/2
      b.tower('brass',gold,.197*sin(a),y+.197*cos(a),s*.307,.026,.02,.026,0,half)
    }
    for(const t of sides){
      b.block('forged',iron,t*.671,y,s*.219,.684,.047,.037)
      b.block('brass',aged,t*1.027,y,s*.228,.105,.105,.024,half/2)
    }
  }
}

// UC 081f and 0820 rotate the *whole footprint* around its south-east
// tile by swapping 828 and 845. The pivot stays on that tile for both
// orientations. Keep the secret door's masonry close to its neighbours.
function stoneDoor(b){
  b.shade(0,0,0,5.75,2.43)
  b.box('stone',0xb4a790,0,1.25,0,3.974,2.438,.782)
  b.cylinder('forged',steel,1.5,1.25,0,.822,2.5,.822)
  for(const s of sides){
    const y=1.25+s*1.104
    b.box('stone',0x90816f,0,y,0,3.982,.21,.862)
    b.cylinder('forged',iron,1.5,y,0,.922,.213,.922)
    for(const t of sides){
      b.cylinder('brass',aged,1.5,y+t*.068,0,.931,.018,.931)
      b.block('forged',iron,-1.897,y,.428*t,.161,.122,.037)
      b.tower('brass',aged,-1.897,y,.451*t,.046,.028,.046,0,half)
    }
    for(const t of sides){
      const x=1.5+.279*s
      b.block('forged',steel,x,1.25,t*.391,.032,2.04,.015)
      for(const h of [.351,2.149])b.block('brass',aged,x,h,t*.399,.077,.077,.013,half/2)
    }
  }
}

// The same mechanism also works the Trinsic gate, without the signal.
export function windlass(b,frame){
  const a=frame*Math.PI*2/3,y=.574
  b.shade(0,0,0,3.83,2.16)
  b.beam('wood',oak,0,.093,0,2.49,.174,.353)
  b.cylinder('forged',steel,0,y,0,.117,2.735,.117,half)
  for(const s of sides){
    const x=s*1.069
    b.beam('wood',oak,x,.091,0,.286,.182,1.593)
    for(const t of sides){
      b.block('forged',iron,x,.094,.654*t,.298,.193,.122)
      b.tower('brass',brass,x,.195,.654*t,.057,.039,.057)
      b.beam('wood',oak,x,.367,.266*t,.163,.705,.144,0,-t*.768)
    }
    b.tower('forged',steel,x,y,0,.336,.309,.336,half)
    b.cylinder('brass',brass,1.231*s,y,0,.185,.061,.185,half)
    b.tower('forged',iron,1.268*s,y,0,.102,.074,.102,half)
    const drum=s*.744
    b.cylinder('wood',oak,drum,y,0,.855,.239,.855,half)
    for(const t of sides)b.cylinder('forged',steel,drum+.095*t,y,0,.909,.052,.909,half)
    for(let i=0;i<10;i++){
      const theta=a+i*Math.PI/5,h=cos(theta),z=sin(theta)
      b.block('brass',frame?brass:aged,drum,y+.429*h,.429*z,.154,.053,.121,0,theta)
      if(b.near)b.tower('brass',brass,.874*s,y+.365*h,.365*z,.048,.046,.048,half)
    }
    // Dropping into the two floor slots, the lines wrap over the back
    // of the spindle. Coils are laid side by side on the wooden core.
    b.beam('forged',iron,.459*s,.028,-.314,.214,.056,.223)
    b.cylinder('wood',brass,.459*s,.31,-.314,.083,.564,.083)
  }
  b.cylinder('wood',oak,0,y,0,.563,1.382,.563,half)
  for(let i=-6;i<=6;i++){
    b.ring('wood',i%2?0xbd9a65:0xac8550,i*.093,y,0,.723,.723,.607,0,0,half)
  }
  const c=cos(a),s=sin(a)
  b.beam('forged',steel,1.31,y+.166*c,.166*s,.079,.403,.088,0,a)
  b.cylinder('brass',brass,1.39,y+.342*c,.342*s,.099,.204,.099,half)
}

// 0817 briefly advances only the selected drum. 0816 also drives it
// through frame two when the central lever engages.
function winch(b,{frame,engaged},lights){
  windlass(b,frame)
  // A signal mounted above the spindle stays visible from the lever
  // platforms, even with the centre plinth between the viewer and gear.
  const selected=engaged===1,lit=frame||selected,h=1.931
  b.beam('wood',oak,0,1.125,-.871,.152,2.25,.164)
  b.beam('forged',iron,0,h,-.748,.686,.686,.151,half/2)
  b.tower('brass',brass,0,h,-.631,.662,.141,.662,0,half)
  b.tower('polished',dark,0,h,-.54,.57,.072,.57,0,half)
  b.ring('brass',aged,0,h,-.492,.468,.468,.292)
  b.rock(lit?'flame':'polished',frame===2?sea:frame?0xe09641:selected?0x884617:0x394153,0,h,-.488,.384,.384,.212)
  for(const t of sides)b.block('brass',gold,0,h+.364*t,-.64,.103,.103,.033,half/2)
  if(lit){
    const span=frame?1.82:1.08
    b.panel('aura',0xffba74,0,h,-.327,span,span)
    lights.push(b.point(0,1.64,.087))
  }else{
    // A glimmer in the bezel also picks out the two idle capstans.
    b.ring('flame',0x412918,0,h,-.451,.451,.451,.068)
    lights.push([...b.point(0,1.33,.21),.95])
  }
}

// The wall switches all share their host's tile. Place the backplate
// flush with the stone, and hinge the grip above or below its axle.
function wallSwitch(b,o){
  const vertical=o.frame&2,sign=o.frame&1?1:-1
  const mount=partitionSwitch(o)
  b.origin(o.x,mount?partitionHeight-.25:o.z*.5,o.y,vertical?half:0)
  if(mount)switchMount(b,sign)
  if(mount)b.origin(o.x+(vertical?.05:0),partitionHeight-.25,o.y+(vertical?0:.05),vertical?half:0)
  b.beam('forged',iron,0,.25,.426,.701,.557,.113)
  b.beam('brass',brass,0,.25,.477,.634,.492,.042)
  b.block('forged',steel,0,.25,.501,.59,.447,.019)
  for(const s of sides){
    b.block('forged',iron,.213*s,.25,.523,.044,.341,.038)
    b.block('flame',sign>0?sea:amber,.213*s,.25+.093*sign,.547,.042,.105,.021)
    for(const t of sides)b.tower('brass',gold,.261*s,.25+.19*t,.519,.044,.038,.044,0,half)
    b.beam('brass',aged,.081*s,.25,.564,.062,.204,.132)
  }
  b.tower('forged',iron,0,.25,.593,.091,.282,.091,half)
  const shaft=(finish,tint,t,r,h)=>b.cylinder(finish,tint,0,.25+t*.548*sign,.574+t*.836,r,h,r,0,half-.58*sign)
  shaft('forged',steel,.137,.063,.287)
  shaft('wood',leather,.272,.106,.179)
  for(const t of [.193,.359])shaft('brass',gold,t,.117,.027)
  b.ball('brass',brass,0,.25+.206*sign,.885,.108,.108,.108)
}

// Floor levers on the selector plinths and the corridor stones use
// the same two mirrored throws as 0313. Preserve the original tile.
function lever(b,o){
  const sign=o.frame&1?-1:1
  b.origin(o.x,o.z*.5,o.y,o.frame&2?half:0)
  b.shade(0,0,0,1.07,1.2)
  b.beam('wood',oak,0,.055,0,.651,.11,.901)
  b.beam('forged',steel,0,.116,0,.605,.057,.836)
  b.block('iron',dark,0,.147,0,.149,.01,.653)
  for(const s of sides){
    b.block('brass',aged,s*.092,.146,0,.025,.023,.698)
    b.tower('forged',iron,s*.176,.18,0,.309,.135,.309,half)
    b.cylinder('brass',brass,s*.244,.18,0,.217,.031,.217,half)
    b.tower('forged',steel,s*.264,.18,0,.118,.033,.118,half)
    for(const t of sides){
      b.tower('brass',brass,s*.236,.149,t*.336,.058,.027,.058)
      b.block(t===sign?'flame':'polished',t===sign?(sign<0?sea:amber):dark,s*.131,.155,t*.288,.041,.016,.145)
    }
  }
  b.cylinder('forged',iron,0,.18,0,.125,.367,.125,half)
  const a=.593*sign
  const shaft=(finish,tint,t,r,h)=>b.cylinder(finish,tint,0,.18+t*cos(a),t*sin(a),r,h,r,0,a)
  shaft('forged',steel,.312,.074,.629)
  shaft('brass',brass,.132,.111,.162)
  shaft('wood',leather,.544,.125,.243)
  for(let i=-2;i<=2;i++)shaft('brass',Math.abs(i)===2?gold:aged,.544+i*.053,.135,i%2?.009:.019)
  shaft('flame',sign<0?0x23565b:0x814417,.41,.124,.021)
  b.ball('brass',brass,0,.18+.665*cos(a),.665*sin(a),.139,.139,.139)
}

export function abyssProp(b,o,lights){
  const {shape:s,frame:f,x,y,z}=o
  // The study uses the same pivot as the dungeon doors. The stone
  // hinge marks the moving part without revealing what lies behind it.
  if(x===2175&&y===1508&&z===0&&o.quality===0&&(s===828||s===845)){
    stoneDoor(b)
    return true
  }
  if(y<=2522)return throneProp(b,o,lights)
  if(x<2577||x>2891||y<2577||y>2876)return false
  if(s===788&&z===1&&x<=2881&&y>=2679&&y<=2856)wallSwitch(b,o)
  else if(s===787&&(z===0||z===2))lever(b,o)
  else if(s===949&&z===0&&y===2691&&[2644,2648,2652].includes(x))winch(b,o,lights)
  else if((s===303||s===876||s===935||s===936)&&z===0){
    const rows=s===935||s===936?0:Math.min(f+1,5)
    shutter(b,rows)
    pressureFrame(b,o,lights,rows)
  }
  else if((s===845||s===828)&&o.quality>0&&z===0)stoneDoor(b)
  else return false
  return true
}
