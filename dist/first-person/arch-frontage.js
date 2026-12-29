// All ornament is local to an existing Exult wall, sash or hanging sign.
// On both orientations the long edge of the map object follows local X.
const sides = [-1,1]
const oak = 0x966645, walnut = 0x603d2e, brass = 0xc59a53, iron = 0x574d48
const trim = 0xd4c4a7, stone = 0xb2a08c
const pigments = [0x994736,0x405e62,0x486044,0x926534,0x534857,0x4e6a85]

export function facade(b,o,w,h,timber) {
  const {block,box} = b
  // Keep the facing inside the ends of the underlying wall. A corner
  // or a doorway can leave the ends and the underside of a post exposed.
  if (w===1) {
    if (timber) {
      box('wood',walnut,0,h*.5,0,1.042,h-.08,1.042)
      for(const t of [.23,h-.18]) block('forged',iron,0,t,0,1.063,.088,1.063)
    } else {
      box('masonry',stone,0,.255,0,1.1,.43,1.1)
      box('plaster',trim,0,h-.193,0,1.12,.173,1.12)
    }
    return
  }
  if (timber) {
    // Limewash panels between the sill and wall plate, with diagonal braces.
    block('plaster',0xe4cda3,0,h*.53,0,w-.025,h-.44,.806)
    for (const s of sides) {
      block('wood',walnut,s*(w*.5-.085),h*.5,0,.157,h-.08,.951)
      block('wood',walnut,0,s<0?.336:h-.13,0,w-.327,.176,.949)
      const run=w/2-.17,rise=h-.6
      block('wood',oak,s*run*.5,h*.54,0,.116,Math.hypot(run,rise),.893,-s*Math.atan(run/rise))
    }
    block('wood',walnut,0,h*.54,0,.117,h-.38,.937)
  } else {
    block('masonry',0x9f988b,0,.268,0,w-.08,.49,.891)
    block('plaster',trim,0,.517,0,w-.04,.127,.933)
    block('wood',walnut,0,h-.22,0,w-.06,.133,.864)
    if (!b.near) return
    for (let x=.33; x<w-.14; x+=.83) {
      block('plaster',stone,x-w/2,h-.281,0,.19,.294,.951)
    }
  }
}

export function windowCasement(b,o,w,h) {
  const tall=h>2, stained=o.shape===512 || o.shape===508
  const {box,block}=b
  const width=w-.68
  const panes=Math.max(2,Math.round(width/.73))
  const border=tall?.169:.127
  const color = [0xf2d196,0xd6c19f,0xe5ad6b,0xcfb6a1][o.frame%4]
  block(stained?'vitrail':'glass',stained?0xffffff:color,0,h/2,0,width,h-.14,.09)
  for(const s of sides) {
    const x=s*(w/2-.157)
    box('masonry',stone,x,h/2,0,.319,h,.841)
    box('plaster',trim,x-s*.172,h/2,0,.142,h,.649)
    block('wood',walnut,x-s*.249,h/2,0,.091,h,.322)
    const y=s<0?.072:h-.074
    const reveal=(s<0?.072:.074)+border/2-.05
    box('plaster',trim,0,s<0?.05+reveal/2:h-.05-reveal/2,0,w,reveal,.94)
    block('stone',stone,0,s<0?.024:h-.024,0,w,.052,1.081)
    if (b.near) {
      for (const t of sides) {
        block('wood',oak,0,y+t*.081,s*.295,width,.035,.127)
        block('plaster',0xe9d2af,x,h/2+t*h*.37,s*.408,.377,.117,.113)
      }
    }
  }
  for(let i=1;i<panes;i++) {
    const x=width*(i/panes-.5)
    block(stained?'forged':'wood',stained?iron:walnut,x,h/2,0,.061,h-.105,.269)
  }
  block('wood',walnut,0,h*.64,0,width,.098,.312)
  if (!b.near || w<3) return
  // Segmental masonry heads. The keystone projects slightly past the arch.
  for (const s of sides) {
    const rx=w*.405, ry=h*.25
    for (let i=0;i<11;i++) {
      const a=Math.PI*(i+.5)/11, c=Math.cos(a), r=Math.sin(a)
      const len=Math.hypot(rx*r,ry*c)*Math.PI/11
      block('plaster',i===5?0xe2ceb4:i%2?stone:trim,rx*c,h*.64+ry*r,s*.17,
        len-.007,i===5?.244:.146,i===5?.207:.142,-Math.atan2(ry*c,rx*r))
    }
  }
}

// The loose hammer in Moonglow is at lift 2, level with the sill. The
// one-lift crate below it is movable. Anchor the shelf to the window
// so taking either item leaves the other in its native position.
function workShelf(b) {
  // Local +X runs south along the sill and -Z faces into the room.
  // The leading edge stops above the footprint of the original tool.
  for(let i=0;i<3;i++) {
    b.box('wood',[oak,0xaf8057,0xa66e41][i],.57+i*.402,-.041,-1.2,.399,.086,1.49)
  }
  b.block('wood',walnut,.972,-.057,-1.964,1.208,.11,.058)
  for(const x of [.51,1.434]){
    b.block('forged',iron,x,-.204,-.412,.116,.408,.083)
    b.block('forged',iron,x,-.105,-1.188,.105,.051,1.49)
    b.block('forged',iron,x,-.241,-1.011,.058,.047,1.184,.194)
    if(!b.near)continue
    b.block('forged',iron,x,-.063,-1.987,.105,.132,.039)
    b.tower('brass',brass,x,-.06,-2.008,.033,.018,.033,0,Math.PI/2)
    for(const z of [-.569,-1.841])b.tower('forged',iron,x,.003,z,.04,.008,.04)
  }
}

// The portcullis travels independently beneath this six-tile lintel.
export function crossbeam(b,w,h) {
  b.box('wood',oak,0,h/2,0,w,h-.048,.437)
  for (const s of sides) {
    b.block('wood',walnut,0,h*.35,.218*s,w-.028,.028,.017)
    for (const x of [(w*.5-.317)*s,1.28*s]) {
      b.box('forged',iron,x,h/2,0,.236,h,.496)
      if (b.near) for (const t of sides) {
        for (const y of [.134,h-.134])
          b.tower('brass',brass,x,y,t*.251,.069,.034,.069,0,Math.PI/2)
        b.block('forged',0x333035,x+t*.106,h/2,0,.021,h,.505)
      }
    }
  }
}

// Posts can carry signs at several lifts or form a stacked flagstaff.
// Keep collars and fastenings tight against the shaft, clear of the text.
export function post(b,o,h) {
  const pale=o.frame===5||o.frame===3,paint=pale?0xd5c5ab:oak
  b.box('wood',paint,0,h/2,0,.19,h,.19)
  if(o.frame===6)return // pennant() supplies the masthead
  b.box('wood',pale?trim:walnut,0,.182,0,.262,.364,.262)
  for (const y of [.088,.358,h-.114]) {
    b.block('forged',iron,0,y,0,.278,.073,.278)
    if(b.near)for(const s of sides){
      b.tower('brass',brass,.14*s,y,0,.043,.024,.043,Math.PI/2)
      b.tower('brass',brass,0,y,.14*s,.043,.024,.043,0,Math.PI/2)
    }
  }
  b.block('wood',paint,0,h-.043,0,.226,.085,.226)
  if(o.frame<2)b.cone('iron',iron,0,h+.081,0,.292,.167,.292)
}

export function shutters(b,o,w,h) {
  const open=o.shape===372 || o.shape===322
  const width=open?w*.172:(w-.89)*.5
  const color=pigments[(o.frame+o.x+o.y)%pigments.length]
  if(o.x===2688&&o.y===1673&&o.z===2&&o.w===1&&o.d===4)workShelf(b)
  // These bays have no separate casement. Recess a continuous timber
  // backing behind both faces of the closed leaves. Run each end into
  // the post or returning wall, which can sit .105 inside its tile.
  if (!open) b.block('wood',walnut,0,h/2,0,w+.24,h,.56)
  for (const s of sides) {
    const x=s*(open ? w*.429 : width*.505)
    if (open) {
      b.block('boards',color,x,h*.5,0,.113,h-.133,1.096)
      for (const t of sides) {
        b.block('wood',walnut,x,h*.5,t*.519,.158,h-.104,.109)
        b.block('wood',oak,x,h*(.5+t*.381),0,.177,.127,1.023)
        b.block('forged',iron,x,h*(.5+t*.309),0,.189,.058,.885)
      }
      if (b.near) for(let i=0;i<7;i++) {
        b.block('wood',color,x,h*(.251+.083*i),0,.155,.062,.944)
      }
      continue
    }
    b.block('boards',color,x,h*.5,0,width,h-.133,.617)
    for (const t of sides) {
      b.block('wood',walnut,x+t*(width/2-.049),h/2,0,.099,h-.097,.643)
      b.block('wood',oak,x,h*(.5+t*.355),0,width-.112,.082,.686)
    }
    if (b.near) {
      for (let i=0;i<6;i++) b.block('wood',color,x,h*(.217+.112*i),0,
          width-.143,.057,.649)
    }
  }
}

export function rampart(b,o,w,h,d) {
  const {block,box} = b
  if (w<3 || d<3) return
  for (const s of sides) {
    const z=s*(d/2+.031)
    block('masonry',0x574f43,0,h*.56,z,.369,1.05,.081)
    block('iron',0x181c20,0,h*.56,z+s*.05,.152,.842,.021)
    for(const t of sides) {
      block('plaster',trim,0,h*.56+t*.527,z,.62,.119,.266)
      block('masonry',stone,t*(w*.5-.32),h*.47,z,.361,h*.779,.342)
      box('plaster',trim,t*(w*.5-.32),h*.764,z,.442,.155,.406)
    }
    for (let i=-2;i<=2;i++) {
      block('plaster',stone,i*.54,h-.376,z,.224,.333,.397)
    }
  }
}

export function shopSign(b,sign) {
  const {cx,cy,cz,width:w,height:h,hanging,stable,vertical,plaque,street,arrows,arm}=sign
  b.origin(cx,cy,cz,vertical?-Math.PI/2:0)
  const color=street?0x603b29:plaque?0x374646:hanging?0x224e49:0x623431
  b.box(plaque?'brass':'wood',plaque?brass:walnut,0,0,0,w,h,.213)
  for (const s of sides) {
    b.block(plaque?'forged':'wood',color,0,0,s*.111,w-.051,h-.046,.031)
    for (const t of sides) {
      b.block('brass',brass,0,t*(h/2-.045),s*.13,w-.087,.012,.01)
      b.block('brass',brass,t*(w/2-.045),0,s*.13,.012,h-.087,.01)
      const x=t*(w/2-.125)
      if(arrows&(t===-1?1:2)) {
        for(const r of sides)b.block('brass',0xf0c97f,x,r*.05,s*.137,.036,.149,.018,t*r*.72)
      } else {
        b.block('forged',iron,x,0,s*.132,.087,.087,.018,Math.PI/4)
        b.ball('brass',brass,x,0,s*.149,.047,.047,.029)
      }
    }
  }
  if(!hanging)return
  if(!stable) {
    b.box('wood',walnut,(1.19-arm)/2,h/2+.32,0,1.19+arm,.108,.135)
    b.box('wood',walnut,.84-arm,h/2-.062,0,1.41,.096,.108,.54)
    b.ball('brass',brass,1.234,h/2+.32,0,.179,.179,.179)
  }
  for(const s of sides) {
    if(stable)for(const t of sides)b.ring('brass',brass,s*w*.353,h/2+.01,t*.135,.084,.14,.09)
    else b.ring('forged',iron,s*w*.353,h/2+.133,0,.142,.39,.17)
  }
}
