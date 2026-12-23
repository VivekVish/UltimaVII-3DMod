import * as THREE from './lib/three.module.min.js'

// Black Gate SHAPES.VGA groups designs by four frames: closed, open,
// locked, magic-locked. Abbey shapes 250 and 392 only have the first two.
const styles={
  225:['abbey'],
  270:['oak','bars','hatch','iron','gilded'],
  432:['oak','gilded','iron']
}
const family={225:225,246:225,250:225,392:225,270:270,376:270,432:432,433:432}
const sides=[-1,1],half=Math.PI/2
const iron=0x444347,steel=0x888581,edge=0xb1a38a,black=0x211a17
const bronze=0x8d6037,gold=0xdba548,wear=0xf5cf87,soot=0x37231b
const peen=new THREE.CylinderGeometry(.32,.5,1,7,1,false)
const loop=new THREE.TorusGeometry(.445,.055,8,32)
const smallLoop=new THREE.TorusGeometry(.421,.079,4,10)
const boss=new THREE.LatheGeometry([
  [.047,0],[.048,.008],[.04,.016],[.04,.024],[.032,.029],[.022,.037],[.012,.04],[0,.04]
].map(([r,y])=>new THREE.Vector2(r,y)),18)
// The scanned metal includes raised horizontal ribs. Keep those on the
// cross rails, but sample the flat hammered steel between them on plates.
const panel=new THREE.BoxGeometry(1,1,1,1,4)
for(let i=0;i<panel.attributes.uv.count;i++){
  const uv=panel.attributes.uv,step=Math.round(4*uv.getY(i))
  uv.setXY(i,uv.getX(i)*.47,.033+.119*(step%2))
}

// A little bevel on the cut edges catches torchlight even at a glancing
// angle. Keep these dies in leaf units so the forged texture retains scale.
function die(points){
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)))
  const geometry=new THREE.ExtrudeGeometry(shape,{
    depth:.018,bevelSize:.005,bevelThickness:.006,bevelSegments:1
  }).translate(0,0,-.009)
  const {position,uv}=geometry.attributes
  const gain=.039/Math.max(...points.map(([,y])=>Math.abs(y)))
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)*.38,.066+gain*position.getY(i))
  return geometry
}
function symmetric(top){
  return die([...top,...top.slice(0,-1).reverse().map(([x,y])=>[x,-y])])
}
const strap=symmetric([
  [0,.081],[.193,.081],[.242,.116],[.31,.116],[.372,.072],[.653,.056],
  [2.8,.047],[2.939,.056],[3.024,.119],[3.102,.119],[3.17,.052],
  [3.265,.052],[3.337,.088],[3.498,0]
])
const leaf=symmetric([[0,.032],[.119,.041],[.186,.077],[.289,0]])
const plate=die([
  [0,.212],[.039,.178],[.097,.17],[.108,.116],[.149,.078],[.124,.028],
  [.124,-.034],[.146,-.07],[.112,-.114],[.09,-.197],[.038,-.228],
  [0,-.275],[-.038,-.228],[-.09,-.197],[-.112,-.114],[-.146,-.07],
  [-.124,-.034],[-.124,.028],[-.149,.078],[-.108,.116],[-.097,.17],[-.039,.178]
])

function stud(b,s,x,y,z,size,tint,finish='brass'){
  b.primitive(peen)(finish,tint,x,y,s*z,size,.022,size,0,s*half)
}

function boards(b,w,h,style){
  const beam=b.near?b.beam:b.block
  const dark=style==='gilded',abbey=style==='abbey',slot=style==='hatch'
  const count=slot?11:10,pitch=w/count
  const shades=dark?[0x374051,0x2a323f,0x384151,0x343c4a]:
    abbey?[0x906344,0x965e36,0x9a704b,0x845937]:[0xa67349,0x916441,0xac7d55,0x986544]
  const bottom=h*.655,top=h*.801
  // A dark core shows in the checks between separately bevelled boards.
  // Cut the actual opening all the way through, including the core.
  const core=(y0,y1)=>b.block('wood',soot,0,(y0+y1)/2,0,w-.045,y1-y0,.139)
  if(slot){core(.027,bottom);core(top,h-.018)}
  else core(.027,h-.018)
  for(let i=0;i<count;i++){
    const x=(i+.5)*pitch-w/2,shade=shades[(i*7+Math.floor(i/3))%4]
    const plank=(y0,y1)=>beam('wood',shade,x,(y0+y1)/2,0,
      pitch-(b.near?.006:.022),y1-y0,.216+.009*Math.sin(i*4.7),i%3===1?Math.PI:0)
    if(slot&&Math.abs(x)<pitch*1.5){plank(.02,bottom);plank(top,h-.009)}
    else plank(.02,h-.009)
    if(slot&&b.near)for(const s of sides)for(const y of [.113,h-.113])
      stud(b,s,x,y+.009*Math.sin(i*13),.11,.032,soot,'iron')
  }
  if(!slot)return
  const x=pitch*1.5,y=(bottom+top)/2
  for(const s of sides){
    beam('wood',0x794828,0,s>0?top:bottom,0,2*x+.188,.092,.315)
    beam('wood',0x966843,s*(x+.023),y,0,.099,top-bottom,.286)
    const bar=b.near?b.tower:b.block
    bar('forged',steel,s*.46*pitch,y,0,.056,top-bottom,.056)
    if(!b.near)continue
    for(const t of sides){
      b.tower('brass',bronze,s*.46*pitch,t>0?top-.064:bottom+.064,0,.081,.045,.081)
      for(const level of [bottom,top])stud(b,t,s*(x+.021),level,.16,.041,edge)
    }
  }
}

function grille(b,w,h){
  // Eight uprights and two cross rails, with open space between them.
  // The heavy rim and latch box travel with the leaf.
  const beam=b.near?b.beam:b.block,bar=b.near?b.tower:b.block
  for(const s of sides){
    beam('forged',iron,s*(w/2-.078),h/2,0,.148,h-.032,.211)
    beam('forged',steel,0,s>0?h-.083:.083,0,w-.024,.129,.226)
  }
  const step=(w-.15)/9
  for(let j=1;j<=8;j++){
    const x=(j-4.5)*step
    bar('forged',j%2?0x747479:0x67676b,x,h/2,0,.094,h-.167,.094)
    if(b.near)for(const t of sides){
      b.tower('forged',iron,x,t>0?h-.207:.207,0,.122,.152,.122)
      b.tower('brass',steel,x,t>0?h-.278:.278,0,.137,.031,.137)
    }
  }
  for(const t of sides){
    const y=h*(.5+t*.253)
    beam('forged',iron,0,y,0,w-.048,.128,.145)
    if(!b.near)continue
    for(const s of sides){
      b.block('brass',steel,0,y+.043,s*.073,w-.249,.013,.01)
      for(let j=1;j<=8;j++)stud(b,s,(j-4.5)*step,y,.078,.058,edge)
    }
  }
  beam('forged',iron,w/2-.35,h*.49,0,.628,.532,.248)
}

function armoured(b,w,h){
  const rail=.311
  const beam=b.near?b.beam:b.block
  beam('forged',0x51555a,0,h/2,0,w-.024,h-.037,.134)
  for(const t of sides){
    beam('forged',0x656367,t*(w-rail)/2,h/2,0,rail,h-.04,.205)
    const y=h*.5+t*(h-rail)/4
    b.primitive(panel)('forged',0x6e727d,0,y,0,w-2*rail-.072,(h-3*rail)/2-.065,.149)
    if(b.near)for(const s of sides){
      // Deep shadow under the lip, then a thin edge of worn steel.
      for(const k of sides){
        b.block('forged',black,k*(w/2-rail-.031),y,s*.075,.077,(h-3*rail)/2,.027)
        b.block('brass',steel,k*(w/2-rail-.054),y,s*.09,.018,(h-3*rail)/2,.014)
        const y1=y+k*((h-3*rail)/4-.034)
        b.block('forged',black,0,y1,s*.075,w-2*rail-.127,.067,.033)
        b.block('brass',steel,0,y1-k*.022,s*.092,w-2*rail-.087,.019,.015)
      }
    }
  }
  for(const y of [rail/2+.02,h/2,h-rail/2-.02]){
    beam('forged',0x616268,0,y,0,w-.02,rail,.22)
    if(!b.near)continue
    for(const s of sides)for(let j=0;j<13;j++){
      const x=(j-6)*(w-.33)/12
      if(y===h/2&&x>w*.304)continue
      stud(b,s,x,y,.118,.069,j%3?steel:edge)
    }
  }
  if(b.near)for(const t of sides)for(const y of [.245,.375,.625,.755])
    for(const s of sides)stud(b,s,t*(w-rail)/2,y*h,.11,.064,steel)
}

function hinges(b,w,h,style){
  const abbey=style==='abbey',gilt=style==='gilded',warm=abbey||gilt
  const pin=-w/2+.071,finish=warm?'brass':'forged',tint=gilt?gold:abbey?bronze:iron
  const studColor=gilt?wear:abbey?gold:steel
  const band=style==='oak'||warm
  const offset=abbey?.356:style==='bars'?.253:style==='iron'?.38:.244
  for(const t of sides){
    const y=h*(.5+t*offset)
    if(!b.near){
      b.block('forged',iron,pin,y,0,.126,.298,.278)
      if(band)for(const s of sides){
        b.block(finish,tint,-.17,y,s*.121,w-.495,.119,.043)
        b.block(finish,tint,w*.298,y,s*.121,.161,.161,.049,.785)
      }
      continue
    }
    b.cylinder('forged',iron,pin,y,0,.126,.414,.126)
    for(const k of sides){
      b.cylinder('brass',studColor,pin,y+k*.157,0,.135,.035,.135)
      b.tower('brass',tint,pin,y+k*.209,0,.103,.038,.103)
    }
    for(const s of sides){
      // The barrel is set into the edge of the leaf. Rounded knuckles
      // wrap from the stile onto each face of the strap.
      b.cylinder(finish,tint,pin,y,s*.114,.121,.244,.121)
      for(const k of sides)
        b.tower('brass',studColor,pin,y+k*.098,s*.114,.132,.022,.132)
      if(!band){
        b.block('forged',iron,pin+.103,y,s*.12,.219,.158,.049)
        stud(b,s,pin+.169,y,.149,.052,edge)
        continue
      }
      const scale=(w-.412)/3.5
      b.primitive(strap)('forged',gilt?0xe0a839:abbey?0xaa743f:0x636569,pin,y,s*.122,
        scale,abbey?1.15:1,1)
      b.block('brass',warm?wear:steel,pin+scale*1.63,y+.031,s*.139,scale*2.495,.011,.008)
      if(warm)b.block('brass',abbey?soot:bronze,pin+scale*1.63,y-.025,s*.139,
        scale*2.495,.011,.008)
      for(const [i,dx] of [.277,.814,1.337,1.861,2.38,3.066,3.34].entries()){
        const size=!i||i===5?.081:.049
        stud(b,s,pin+dx*scale,y,.146,size,studColor)
      }
      for(const k of sides){
        const x=pin+scale*3.06
        b.primitive(leaf)('forged',warm?gold:steel,x,y+k*.093,s*.12,.66,.65,1,k*.75)
        if(warm)stud(b,s,x+.089,y+k*.168,.139,.036,wear)
      }
    }
  }
}

function hardware(b,w,h,style,state){
  const magic=state===3,locked=state===2
  const warm=style==='gilded'||style==='abbey'
  const tint=warm?gold:steel, rim=warm?wear:edge
  const x=w/2-.423,y=Math.min(1.31,h*.486),z=style==='bars'?.141:.125
  const stamp=b.primitive(plate)
  for(const s of sides){
    if(!b.near){
      b.block('forged',warm?bronze:iron,x,y,s*z,.259,.345,.039)
      b.block('brass',rim,x,y+.067,s*(z+.058),.083,.082,.11)
      b.primitive(smallLoop)(magic?'flame':'brass',magic?0x4ff7b7:tint,
        x,y-.036,s*(z+.101),.244,.244,.195)
      if(locked)b.block('brass',gold,x,y-.055,s*(z+.03),.119,.12,.038)
      continue
    }
    stamp('forged',warm?bronze:iron,x,y,s*z,1,1,1)
    stamp('brass',warm?gold:steel,x,y,s*(z+.015),.89,.918,.62)
    stamp('forged',warm?0x785338:0x433f3d,x,y,s*(z+.024),.809,.864,.48)
    for(const t of sides)for(const k of sides)
      stud(b,s,x+t*.077,y+(k>0?.132:-.109),z+.036,.031,rim)
    if(magic){
      b.tower('brass',gold,x,y-.016,s*(z+.047),.331,.063,.331,0,half)
      b.cylinder('iron',0x17362e,x,y-.016,s*(z+.082),.279,.021,.279,0,half)
      b.primitive(loop)('flame',0x4ff7b7,x,y-.016,s*(z+.099),.229,.229,.129)
      b.ring('brass',gold,x,y-.016,s*(z+.094),.18,.18,.17)
      b.foliage('brass',0x299662,x,y-.016,s*(z+.107),.138,.158,.078,0,0,half*.5)
      for(let i=0;i<8;i++){
        const angle=i*half*.5
        const dx=Math.sin(angle),dy=Math.cos(angle)
        stud(b,s,x+.133*dx,y-.016+.133*dy,z+.095,.03,wear)
        if(i%2===0)b.foliage('flame',0x9dffd6,x+.117*dx,y-.016+.117*dy,s*(z+.106),
          .028,.082,.023,-angle)
      }
      continue
    }
    // A ring pull hangs from a turned boss. Its upper arc is captured
    // in the boss while the rest clears the escutcheon and keyhole.
    b.tower('brass',tint,x,y+.064,s*(z+.051),.15,.049,.15,0,half)
    b.cylinder('brass',warm?bronze:iron,x,y+.064,s*(z+.089),.079,.071,.079,0,half)
    b.primitive(boss)('brass',rim,x,y+.064,s*(z+.114),1,1,1,0,s*half)
    b.primitive(loop)('brass',tint,x,y-.039,s*(z+.112),.239,.244,.246,0,-s*.143)
    if(locked){
      b.cylinder('brass',gold,x,y-.056,s*(z+.047),.11,.032,.135,0,half)
      b.cylinder('iron',0x120e0e,x,y-.043,s*(z+.065),.041,.01,.041,0,half)
      b.cone('iron',0x120e0e,x,y-.073,s*(z+.066),.044,.057,.01)
    }else stud(b,s,x,y-.184,z+.038,.049,tint)
  }
}

// Local X follows the leaf. The caller owns the origin, hinge transform,
// contact shadow and native interaction. Reflection never changes the art.
export function doorLeaf(b,o,w,h){
  const style=styles[family[o.shape]]?.[(o.frame&28)>>2]
  if(!style)return
  if(style==='bars')grille(b,w,h)
  else if(style==='iron')armoured(b,w,h)
  else boards(b,w,h,style)
  hinges(b,w,h,style)
  hardware(b,w,h,style,o.frame&3)
}
