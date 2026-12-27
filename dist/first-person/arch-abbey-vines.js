import {BufferGeometry,Float32BufferAttribute,CylinderGeometry,SphereGeometry,TorusGeometry} from './lib/three.module.min.js'

const wood=0xa0693e,oak=0x835636,dark=0x563729,iron=0x454042,brass=0xc39251
const half=Math.PI/2,sides=[-1,1]
const hoop=new CylinderGeometry(.5,.5,1,32,1,true)
const surface=new CylinderGeometry(.5,.5,1,32)
const wheel=new TorusGeometry(.54,.046,6,32)
const berry=new SphereGeometry(.5,7,4)

// The western 656 frame is an open round vat, already full of must.
// Keep the top below the 3-lift rim so it can be seen at eye level.
function vat(b){
  b.shade(0,0,0,5.1,5.1)
  const count=32
  const stave=[0x9c6736,0xb97d49,0xa56a41,0xad7542,0x925937]
  for(let i=0;i<count;i++){
    const a=4*half*i/count,c=Math.cos(a),s=Math.sin(a)
    b.box('wood',stave[i%5],s*1.656,.73,c*1.656,.331,1.45+.021*Math.cos(i*19),.134,0,.066,a)
    if(i%4===0&&b.near)for(const y of [.224,1.192]){
      const r=1.718+.066*(y-.73)+.036
      b.cylinder('brass',brass,s*r,y,c*r,.081,.046,.081,0,half,a)
    }
  }
  const band=b.primitive(hoop)
  for(const y of [.224,.49,1.192]){
    const r=1.785+.066*(y-.73)
    band('forged',iron,0,y,0,2*r,.124,2*r,0,0,Math.PI/count)
    band('brass',0xaa8153,0,y+.04,0,2*r+.009,.018,2*r+.009,0,0,Math.PI/count)
  }
  b.primitive(surface)('polished',0x68183b,0,1.293,0,3.328,.068,3.328)
  if(!b.near)return
  for(let i=0;i<46;i++){
    const a=i*2.42,r=i%6?1.34+.24*Math.sin(i*6.023):i*.02
    b.rock('polished',i%3?0x92284a:0x50172e,r*Math.cos(a),1.328,r*Math.sin(a),
      .094+.046*Math.cos(i),.046,.131,0,0,a)
  }
}

// The eastern frame is the square screw press. The bed, bridge, spindle
// and handwheel all fit the same 4 x 4 footprint and 1.5 high pick box.
function press(b){
  b.shade(0,0,0,5.25,5.25)
  for(const s of sides){
    b.box('wood',dark,0,.102,s*1.052,3.58,.204,.304)
    b.box('wood',oak,0,.34,s*1.435,3.32,.438,.212)
    b.box('wood',wood,s*1.558,.34,0,.205,.438,2.69)
    b.block('wood',wood,0,.49,s*1.543,3.32,.039,.025)
    for(const x of [-1.468,1.468]){
      b.block('forged',iron,x,.337,s*1.551,.15,.438,.041)
      for(const y of [.23,.441])b.cylinder('brass',brass,x,y,s*1.577,.058,.041,.058,0,half)
    }
    b.box('forged',iron,s*1.541,.789,0,.234,.889,.266)
    b.block('forged',iron,s*1.378,.977,0,.181,.563,.246,s*.76)
    b.box('forged',iron,s*1.545,.537,0,.339,.172,.39)
    b.box('brass',brass,s*1.545,.646,0,.261,.072,.309)
    b.cylinder('brass',brass,s*1.542,1.137,.157,.103,.057,.103,0,half)
    b.box('wood',oak,0,.674,s*.629,2.491,.118,.17)
  }
  b.block('boards',dark,0,.248,0,3.057,.093,2.789)
  b.block('polished',0x591b36,0,.341,0,2.986,.131,2.731)
  for(let i=-3;i<=3;i++)b.box('wood',i%2?wood:oak,i*.369,.538,0,.366,.166,2.448)
  b.box('forged',iron,0,1.151,0,3.287,.209,.327)
  b.block('brass',0x987446,0,1.15,0,2.69,.058,.337)
  b.cylinder('forged',iron,0,.642,0,.659,.155,.659)
  b.cylinder('brass',brass,0,.735,0,.41,.053,.41)
  b.cylinder('forged',iron,0,1.069,0,.18,.726,.18)
  for(let i=0;i<5;i++)b.cylinder('forged',0x888381,0,.801+i*.053,0,.232,.029,.232,.078)
  b.tower('forged',iron,0,1.157,0,.467,.316,.467)
  b.tower('brass',brass,0,1.271,0,.48,.056,.48)
  b.primitive(wheel)('forged',iron,0,1.423,0,1,1,1,0,half)
  for(let i=0;i<3;i++)b.box('forged',iron,0,1.423,0,1.062,.054,.058,0,0,i*Math.PI/3)
  b.tower('brass',brass,0,1.44,0,.246,.113,.246)
  b.box('wood',dark,0,.263,1.733,.349,.085,.486)
  for(const s of sides)b.block('wood',oak,s*.153,.308,1.733,.067,.141,.484)
}

// Folded, lobed leaves. Both sides are visible through the laths.
function vineLeaf(){
  const shape=new BufferGeometry(),points=[],faces=[],uv=[]
  const rim=[[0,.46],[.14,.235],[.157,.069],[.434,.19],[.385,-.035],[.269,-.161],
    [.379,-.284],[.216,-.394],[.071,-.328],[0,-.263]]
  for(const s of sides){
    const start=points.length/3
    points.push(0,-.12,0)
    uv.push(.5,.38)
    for(const [x,y] of [...rim,...rim.slice(1,-1).reverse().map(([x,y])=>[-x,y])]){
      points.push(x,y,.124*Math.abs(x*2)-.072*y)
      uv.push(.5+x,.5+y)
    }
    for(let i=1;i<=18;i++){
      const a=start+i,c=start+1+i%18
      faces.push(start,s>0?c:a,s>0?a:c)
    }
  }
  shape.setAttribute('position',new Float32BufferAttribute(points,3))
  shape.setAttribute('uv',new Float32BufferAttribute(uv,2))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  return shape
}
const leaf=vineLeaf()

// Each four-tile lattice rests on the corners of a square of native
// posts. Fruit remains a separate portable object, including after harvest.
function trellis(b,o,objects){
  const draw=b.primitive(leaf)
  const frame=o.frame&31,rail=frame&1?0xe1d8c9:oak,trim=frame&1?0xb5a799:dark
  if(o.shape===713){
    b.shade(0,0,0,.942,.942)
    b.box('wood',rail,0,1.25,0,.19,2.5,.19)
    b.block('wood',trim,0,2.315,0,.224,.126,.224)
    if(frame!==2){
      b.box('wood',rail,0,2.414,0,.32,.085,.32)
      b.box('wood',trim,0,.164,0,.258,.328,.258)
      b.block('wood',rail,0,.348,0,.29,.055,.29)
    }
    if(frame>=4)return
    if(b.near){
      const a=(o.x+o.y)*1.31
      for(let i=0;i<5;i++){
        const t=a+i*1.4
        b.block('wood',dark,.114*Math.sin(t),.25+i*.5,.114*Math.cos(t),
          .067,i===0&&frame===3?.508:.549,.064,-.354,0,t)
        draw('plaster',i%2?0x697e37:0x546933,.156*Math.sin(t),.89+.32*i,.156*Math.cos(t),
          .398,.481,.48,.21*i,.52,t)
      }
    }
    return
  }
  // The native post lands half a tile in from the south-east corner.
  for(let i=0;i<=4;i++){
    const w=i%4?.079:.124
    if(i!==4||!objects.some(p=>p.shape===684&&p.z===o.z&&p.x===o.x&&p.y===o.y-4))
      b.block('wood',rail,-.5,0,1.5-i,4,.117,w)
    if(i!==4||!objects.some(p=>p.shape===684&&p.z===o.z&&p.x===o.x-4&&p.y===o.y))
      b.block('wood',trim,1.5-i,.094,-.5,w,.096,4)
  }
  if(frame!==2&&b.near)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    b.block('wood',trim,i-.5,-.061,j-.5,.054,.026,.054)
  if(frame<2)return
  // Train the vines along the laths in irregular runs. Keep the leaves
  // close to the stems so no isolated sprays hover below the canopy.
  for(let i=0;i<(b.near?36:16);i++){
    const a=o.x*1.147+o.y*2.36+i*4.87
    const x=i%4-1.5+.16*Math.sin(a),z=(i>>2)%4-1.5+.11*Math.cos(a)
    const size=.702+.247*Math.cos(4*a)
    if(i<4&&b.near)b.block('wood',0x54341f,i-1.5,-.028,-.5,.05,.063,4,.06,0,.034*Math.sin(a))
    draw('plaster',i%3?0x58702a:0x919737,x,.043+.148*Math.sin(a),z,
      size,size,size,a,half+.88*Math.sin(i),a*3)
  }
  if(frame===3&&b.near)for(let i=0;i<5;i++){
    const x=i%3-1.5,z=(i*2%3)-1.5+(i>2?1:0),y=-.23-.07*Math.sin(i+o.x)
    b.block('wood',dark,x,y/2,z,.03,-y,.03)
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4
      b.foliage('plaster',j%2?0xff9d94:0xe56772,x+.077*Math.sin(a),y,z+.077*Math.cos(a),
        .123,.087,.16,0,-.28,a)
    }
    b.rock('plaster',0xffd778,x,y-.034,z,.097,.063,.097)
  }
}

// The garden alternates bare and flowering whitewashed panels alongside
// a plain oak walk. Match the separate supports only under real panels,
// since the same post frames also mark traps elsewhere.
export function gardenTrellis(b,o,objects){
  if(o.shape!==684){
    if(o.shape!==713||o.frame<2||o.frame>5)return false
    if(!objects.some(p=>p.shape===684&&p.z===o.z+5&&
      p.x>=o.x&&p.x<=o.x+4&&p.y>=o.y&&p.y<=o.y+4))return false
  }
  trellis(b,o,objects)
  return true
}

// The loose bunches hang three lifts up. Some are over missing lattice
// sections, so run the stem up to the nearest real support in that case.
function grapes(b,o,objects){
  let dx,dz,distance=9
  for(const p of objects){
    if(p.shape!==713&&p.shape!==684)continue
    const x=p.x-o.x,z=p.y-o.y
    if(p.shape===684&&x>=0&&x<=4&&z>=0&&z<=4){
      dx=dz=0
      break
    }
    if(p.shape===713&&x*x+z*z<distance){
      distance=x*x+z*z
      dx=x
      dz=z
    }
  }
  if(dx===undefined)return false
  const len=Math.hypot(dx,dz)
  b.block('wood',dark,dx/2,.71,dz/2,.038,Math.hypot(len,.602),.038,
    0,Math.atan2(len,.602),Math.atan2(dx,dz))
  b.primitive(leaf)('plaster',0x647433,.143,.436,.061,.39,.41,.3,-1.37,.415,.21)
  const draw=b.primitive(berry)
  for(let i=0;i<14;i++){
    const a=i*2.399,r=.036+.011*i
    draw('polished',i%3?0x471f47:0x612c56,r*Math.sin(a),.066+i*.024,r*Math.cos(a),
      .148,.166,.148,0,0,a)
  }
  return true
}

export function vineyard(b,o,objects){
  const {x,y,z,shape,frame}=o
  if(shape===656&&z===0&&y===303&&(x===313||x===319)&&(frame===0||frame===1)){
    if(frame===1)vat(b)
    else press(b)
    return true
  }
  if(x>307)return false
  if(shape===377&&frame===19&&z===3)return grapes(b,o,objects)
  if(x%4!==3||y%4!==3||frame!==2)return false
  if((shape===684&&z===5)||(shape===713&&z===0)){
    trellis(b,o,objects)
    return true
  }
  return false
}
