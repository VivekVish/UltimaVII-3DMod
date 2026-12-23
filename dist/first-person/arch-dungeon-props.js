import {Shape,ExtrudeGeometry} from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const oak=0x95613d,dark=0x583323,edge=0xb27c4e
const wrought=0x534f4b,rust=0x71472e,steel=0x8f9598,black=0x302b2b

// Both cheeks of the stocks have open cuts through the timber. The
// builder reflects the same board above and below the hinge line.
function cheek(stocks){
  const p=new Shape()
  p.moveTo(-.699,0)
  for(const [x,r] of stocks?[[-.426,.075],[0,.146],[.426,.075]]:[[0,.141]]){
    p.lineTo(x-r,0)
    p.absarc(x,0,r,Math.PI,0,true)
  }
  p.lineTo(.699,0)
  p.lineTo(.699,.222)
  p.lineTo(-.699,.222)
  p.closePath()
  return new ExtrudeGeometry(p,{depth:.114,bevelSize:.006,bevelThickness:.006,
    bevelSegments:1,curveSegments:7}).translate(0,0,-.057)
}
let stocksBoard,neckBoard

function bolt(b,x,y,z){
  b.tower('iron',steel,x,y,z,.057,.032,.057,0,half)
}

function posts(b,height){
  for(const s of sides){
    const x=s*.796
    b.box('wood',dark,x,.079,0,.322,.158,.957)
    b.box('wood',oak,x,height*.5,0,.191,height,.189)
    b.shade(x,0,0,.596,1.177)
    for(const t of sides){
      b.block('wood',oak,x,.294,t*.236,.114,.528,.109,0,-t*.681)
      if(!b.near)continue
      b.block('forged',wrought,x,.14,t*.398,.336,.049,.092)
      b.tower('iron',steel,x,.17,t*.398,.052,.023,.052)
    }
    for(const y of [.486,height-.132]){
      b.block('forged',wrought,x,y,0,.206,.105,.208)
      if(b.near)for(const t of sides)bolt(b,x,y,t*.106)
    }
  }
}

function clamp(b,stocks,y,z){
  const board=stocks?(stocksBoard??=cheek(true)):(neckBoard??=cheek(false))
  for(const s of sides){
    b.primitive(board)('wood',s>0?edge:oak,0,y+s*.009,z,1,1,1,0,s>0?0:Math.PI)
    b.block('forged',wrought,s*.616,y,z,.084,.454,.142)
    if(b.near)for(const t of sides)for(const u of sides)
      bolt(b,s*.616,y+t*.158,z+u*.079)
  }
  b.block('forged',black,.618,y+.064,z+.094,.167,.059,.074)
  b.ring('iron',steel,.616,y+.002,z+.139,.073,.117,.117)
  b.beam('forged',rust,.616,y-.06,z+.145,.099,.093,.066)
}

function stocks(b,f){
  if(f===0){
    posts(b,1.48)
    clamp(b,true,1.065,0)
    return
  }
  // Broken planks and hinge hardware occupy the remaining stock frames.
  const span=[0,1.72,1.57,1.48,1.45,1.07][f]??1
  b.beam('wood',oak,0,.08,0,span,.16,.258,0,0,.128)
  b.block('forged',wrought,-span*.387,.097,.051,.099,.193,.286,0,0,.128)
  for(const s of sides)b.block('wood',edge,s*span*.304,.188,.04,.234,.124,.118,0,0,.128)
  if(f<3)b.beam('wood',dark,-.11,.27,-.098,span*.777,.156,.198,0,0,-.27)
  b.shade(0,0,0,span+.24,.675)
}

// 709 is the independent north-south bench, one tile north of 734.
// Its local X already follows world Z. The long end meets the uprights.
function bench(b){
  for(const s of sides){
    b.beam('wood',dark,s*1.066,.164,0,.154,.155,1.618)
    b.beam('wood',oak,0,.72,s*.526,2.901,.197,.14)
    b.shade(s*1.066,0,0,.723,2.084)
    for(const t of sides){
      b.box('wood',dark,s*1.066,.429,t*.526,.178,.858,.164)
      b.block('forged',wrought,s*1.066,.661,t*.526,.201,.12,.182)
      if(b.near)bolt(b,s*1.066,.669,t*.629)
    }
  }
  for(let i=-2;i<=2;i++){
    b.box('wood',[edge,oak,0x996b4c,dark,oak][i+2],0,.886,i*.256,2.956,.117,.254)
    if(b.near)for(const s of sides)b.tower('iron',wrought,s*1.066,.945,i*.256,.043,.012,.043)
  }
  for(const x of [-.853,.777]){
    b.block('linen',0x4f2b20,x,.955,0,.093,.02,1.286)
    for(const s of sides)b.block('linen',dark,x,.846,s*.644,.093,.232,.022)
  }
  b.puddle('iron',0x60291e,1.128,.948,-.038,.431,.298,1,0,-half,-.278)
}

let cutter
function guillotine(b,f){
  posts(b,2.46)
  b.box('wood',dark,0,2.363,0,1.942,.252,.29)
  b.box('wood',oak,0,.151,0,1.446,.231,.212)
  clamp(b,false,1.042,.209)
  for(const s of sides){
    b.block('forged',wrought,s*.696,1.448,0,.057,1.598,.157)
    b.block('forged',wrought,s*.796,2.336,0,.099,.292,.317)
    b.block('wood',dark,s*.796,1.049,.162,.19,.541,.246)
    if(b.near)for(const t of sides)bolt(b,s*.796,2.347,t*.167)
  }
  // The original script changes the frame on the way down and back up.
  const y=2.043-[0,.042,.163,.328,.722,.981,1.28,1.28,1.28,.973,.707,.341,.082][f]
  b.beam('wood',oak,0,y,0,1.37,.18,.161)
  if(!cutter){
    const p=new Shape()
    p.moveTo(-.634,0)
    p.lineTo(-.634,-.421)
    p.lineTo(.634,-.185)
    p.lineTo(.634,0)
    p.closePath()
    cutter=new ExtrudeGeometry(p,{depth:.031,bevelThickness:.009,bevelSize:.011,bevelSegments:1})
  }
  b.primitive(cutter)('iron',steel,0,y-.074,-.016,1,1,1)
  b.block('polished',0xcdc6b6,0,y-.382,0,1.303,.029,.043,.184)
  b.cylinder('straw',0xb58a58,0,(2.254+y)*.5,0,.034,2.254-y,.034)
  if(b.near)for(const s of sides)for(const t of sides)bolt(b,s*.511,y,t*.087)
}

function cage(b,f){
  if(f===2){
    for(let i=0;i<25;i++)
      b.ring('forged',i%3?wrought:rust,0,.091+i*.117,0,.103,.181,.159,0,0,(i%2)*half)
    return
  }
  // The upper box is a wire mesh. The lower cage is formed by a series
  // of elliptical hoops clasped to the two long side straps.
  b.shade(0,0,0,1.496,1.336)
  b.cylinder('forged',wrought,0,.061,0,.926,.107,.744)
  for(let i=0;i<8;i++){
    const width=[.77,.839,.856,.879,.94,1.067,1.13,1.053][i]
    b.ring('forged',i===0||i===7?rust:wrought,0,.12+.241*i,0,width,width*.833,.27,0,half)
  }
  for(const s of sides){
    for(const t of sides){
      b.block('forged',wrought,.302*s,.987,.257*t,.054,1.847,.047,-s*.053,-t*.04)
      b.block('forged',black,.291*s,2.089,.291*t,.05,.604,.05)
    }
    const step=b.near?1:2
    for(let i=-2;i<=2;i+=step){
      b.block('iron',steel,.109*i,2.089,.291*s,.016,.564,.016)
      b.block('iron',steel,.291*s,2.089,.109*i,.016,.564,.016)
      b.block('iron',wrought,0,2.089+.109*i,.291*s,.582,.016,.016)
      b.block('iron',wrought,.291*s,2.089+.109*i,0,.016,.016,.582)
    }
    b.block('forged',wrought,0,2.089+s*.294,0,.619,.052,.618)
    b.block('forged',wrought,s*.154,2.519,0,.048,.411,.04,s*.776)
  }
  for(let i=0;i<3;i++)b.ring('forged',wrought,0,2.677+i*.114,0,.118,.174,.145,0,0,(i%2)*half)
  b.beam('forged',rust,.226,2.052,.339,.086,.132,.043)
}

export function dungeonProp(b,o){
  if(o.actor)return false
  const f=o.frame&31
  switch(o.shape){
    case 708: stocks(b,f); break
    case 709: if(!f)bench(b); break
    case 734: if(f<=12)guillotine(b,f); break
    case 855: cage(b,f); break
    default: return false
  }
  return true
}
