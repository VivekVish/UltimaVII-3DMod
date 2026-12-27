import {PlaneGeometry} from './lib/three.module.min.js'

const half=Math.PI/2,sides=[-1,1]
const iron=0x3f3b39,steel=0x726b60,rust=0x7c4d32,ash=0x66402b

// The casements above the three knee walls on the south-west tower's
// upper floor are open ironwork. The locked leaf is a separate object.
export function prisonGrille({shape,frame,x,y,z}){
  return z===7&&(
    shape===732&&frame===6&&(x===886&&y===1221||x===880&&y===1225)||
    shape===438&&frame===8&&x===889&&y===1231)
}

// In the tower and on the wall walk the fortress capstones double as flooring.
// Their projecting trim overlaps. Lay one continuous course just above
// it, within the original bounds, below the props' contact shadows.
export function prisonPaving(b,{x,y,z,h,shape},w,d){
  const tower=x>=880&&x<=895&&y>=1216&&y<=1231
  const walk=shape===192&&x>=899&&x<=927&&y===1225
  if(z!==0||h!==5||!tower&&!walk)return
  // Carry the same joints across the two rotated half-blocks, too.
  const tile=new PlaneGeometry(w,d)
  const {position,uv}=tile.attributes
  for(let i=0;i<position.count;i++){
    const [u,,v]=b.point(position.getX(i),0,-position.getY(i))
    uv.setXY(i,u-879.5,1231.5-v)
  }
  b.primitive(tile)('masonry',0x99978f,0,2.508,0,1,1,1,0,-half)
}

function grille(b,o,daylight){
  // The third opening looks into the guard room and admits no sunlight.
  if(o.x!==886)daylight.push([...b.point(0,.71,-1.16),o.d>o.w?1:0,o.d>o.w?0:-1])
  b.box('masonry',0x959287,0,.061,0,4,.122,.974)
  b.box('masonry',0x928779,0,1.409,0,4,.182,.937)
  for(const s of sides){
    b.box('masonry',0x938e84,s*1.889,.721,0,.222,1.221,.897)
    b.box('plaster',0x95887a,s*1.827,1.266,0,.337,.126,.955)
  }
  for(const y of [.15,1.29])b.block('forged',iron,0,y,0,3.61,.069,.181)
  // Leave the middle of each tile open at eye level.
  for(let i=-2;i<=2;i++){
    const x=i*.642
    b.tower('forged',iron,x,.72,0,.092,1.14,.092,0,0,.37)
    if(!b.near)continue
    for(const s of sides){
      const y=.72+s*.507
      b.box('forged',iron,x,y,0,.137,.119,.158)
      b.tower('forged',steel,x,y-s*.062,0,.143,.022,.143)
      b.tower('forged',rust,x,y-s*.09,0,.117,.027,.117)
      for(const t of sides)b.tower('brass',steel,x,y,t*.087,.039,.027,.039,0,half)
    }
  }
}

// A single hooded light by the lock, on the guard side of the pier.
// Its bracket stops outside the moving leaf, including when swung open.
function wardLight(b,lights){
  const z=-.802
  b.box('forged',iron,0,1.91,-.51,.234,.657,.106)
  b.box('forged',iron,0,2.161,-.703,.055,.058,.53)
  b.block('forged',iron,0,2.058,-.644,.038,.043,.296,0,.808)
  b.ring('forged',steel,0,2.093,z,.108,.156,.161)
  b.cone('forged',iron,0,1.976,z,.467,.171,.467)
  b.tower('flame',0xffcc7a,0,1.699,z,.284,.38,.284)
  b.tower('forged',iron,0,1.453,z,.228,.113,.228)
  for(const s of sides){
    b.tower('forged',iron,0,1.699+s*.204,z,.38,.065,.38)
    b.tower('brass',0xb47c46,0,1.699+s*.174,z,.361,.018,.361)
  }
  for(let i=0;i<8;i++){
    const a=half*(i+.5)*.5
    b.block('forged',iron,.15*Math.cos(a),1.698,z+.15*Math.sin(a),.025,.372,.022)
  }
  b.panel('aura',0xffffff,0,1.699,z-.184,1.41,1.4,1,0,0,Math.PI)
  lights.push(b.point(0,1.668,z-.343))
}

function anchor(b,x,y,z,links){
  b.box('forged',iron,x,y,z,.198,.251,.049)
  b.ring('forged',rust,x,y,z-.071,.164,.173,.198,0,0,half)
  b.ring('forged',steel,x,y-.094,z-.125,.241,.258,.239)
  if(!b.near)return
  for(const s of sides)for(const t of sides)
    b.tower('brass',steel,x+s*.067,y+t*.091,z-.03,.03,.034,.03,0,half)
  for(let i=0;i<links;i++){
    b.ring('forged',i%3?iron:rust,x,y-.24-i*.085,z-.118,.073,.133,.112,0,0,i%2?-.16:1.36)
  }
}

function gatePier(b,lights,lamp){
  b.shade(0,0,0,2.39,2.16)
  b.block('stone',0x625f59,0,1.25,0,.992,2.5,.951)
  // Dressed quoins, with the iron straps set into the bed joints.
  for(let i=0;i<6;i++){
    b.box('masonry',i%2?0x948779:0xaaa293,0,.278+i*.391,0,.994,.389,i%2?.991:.981)
  }
  for(const y of [.161,2.321]){
    b.box('plaster',0x928b83,0,y,0,.987,.281,1.05)
    b.block('forged',iron,0,y,0,1,.116,1.086)
    if(b.near)for(const s of sides)for(const t of sides)
      b.tower('brass',steel,t*.32,y,s*.544,.054,.041,.054,0,half)
  }
  if(lamp)wardLight(b,lights)
  else anchor(b,0,1.395,-.504,4)
}

// Hand-cut marks on the lightest stones, with a chipped edge catching
// the light. Keep the wall in front of the gate free of freestanding props.
function cellWall(b){
  b.shade(0,0,0,6,2.93)
  b.box('stone',0x948e82,0,1.25,0,4,2.5,.81)
  b.box('masonry',0x777267,0,.184,0,4,.368,.901)
  b.box('masonry',0x887e70,0,2.367,0,4,.266,.905)
  for(const s of sides){
    b.box('masonry',0x938c7e,s*1.724,1.233,-.394,.54,2.466,.128)
    b.box('plaster',0xa3977f,s*1.724,2.108,-.396,.562,.132,.181)
    anchor(b,s*1.72,1.393,-.463,s>0?8:1)
  }
  if(!b.near)return
  b.box('plaster',0x99907d,.671,1.289,-.401,1.029,.433,.049)
  for(let i=0;i<12;i++){
    const x=.929-.048*i-.053*Math.floor(i/5),y=1.304+.02*Math.sin(i)
    const a=i%5===4?1.018:.118*Math.cos(i*14)
    const length=i%5===4?.269:.123+.046*Math.sin(i*5)
    const dx=i%5===4?.114:0
    b.block('iron',0x584a3a,x+dx,y,-.428,.013,length,.005,a)
    b.block('iron',0xcebea8,x+dx+.007,y+.005,-.429,.005,length*.91,.004,a)
  }
}

// Form the fabric as continuous folds instead of stacking flat rectangles.
// Adjacent strips evaluate the same edge, including the fine woven stripes.
function fold(b,tint,cols,rows,sample){
  const mesh=new PlaneGeometry(1,1,cols,rows)
  const {position,uv}=mesh.attributes
  for(let i=0;i<position.count;i++){
    const [x,y,z]=sample(uv.getX(i),1-uv.getY(i))
    position.setXYZ(i,x,y,z)
    uv.setXY(i,x*1.73,z*1.73)
  }
  mesh.computeVertexNormals()
  b.primitive(mesh)('linen',tint,0,0,0,1,1,1)
}

function chaff(b,x,z,w,d,count){
  if(!b.near)return
  for(let i=0;i<count;i++){
    const a=i*2.4,r=Math.sqrt(i/count)
    const px=x+w*r*Math.cos(a),pz=z+d*r*Math.sin(a)
    b.block('iron',i%3?0xb89a62:0x907146,px,.018+.004*(i%3),pz,.084+.054*Math.sin(i),.008,.012,0,0,a*3.43)
  }
}

// The bed without a separate spread is a low straw tick. Its surface
// and bolster are aligned to the usual one-lift sleeping pose.
function pallet(b){
  b.shade(0,0,0,6.28,4.13)
  b.box('wood',ash,0,.092,0,4.817,.172,2.811)
  b.box('straw',0xbb965f,0,.253,0,4.722,.233,2.688)
  b.beam('linen',0xb99462,0,.366,0,4.701,.093,2.668)
  for(const s of sides){
    b.box('wood',ash,s*2.411,.126,0,.115,.236,2.895)
    b.box('wood',0x885839,0,.122,s*1.392,4.77,.233,.119)
    if(b.near)for(const t of sides)
      b.tower('forged',steel,t*2.242,.123,s*1.451,.054,.033,.054,0,half)
  }
  // A single twisted neck roll at the head, cinched in cord.
  b.cylinder('linen',0xd2b487,-1.772,.514,-.131,.389,2.134,.367,0,half,.057)
  for(const s of sides){
    b.cylinder('linen',0x806142,-1.772+s*.054,.514,-.131+s*.952,.401,.049,.381,0,half,.057)
    b.ball('linen',0xb99b6f,-1.772+s*.059,.514,-.131+s*1.052,.369,.354,.195)
  }
  const stripes=[[0,.052,0xac8057],[.052,.791,0x86624b],[.791,.821,0x4f3c36],
    [.821,.852,0xc8aa76],[.852,.873,0x594036],[.873,1,0x8b674d]]
  for(const [left,right,tint] of stripes){
    const cols=Math.max(1,Math.round((right-left)*(b.near?39:12)))
    fold(b,tint,cols,b.near?37:12,(u,v)=>{
      const t=left+u*(right-left),q=v*2-1,edge=Math.max(0,Math.abs(q)-.8)*5
      const phase=5*q+2*Math.cos(7*t),dip=.04*Math.cos(18*t+phase)
      const x=-1.11+3.31*t+.126*q+.112*Math.sin(q*3.78+t*4)
      const z=1.426*Math.sin(1.47*q)+.028*q*edge+.017*Math.cos(10*t)
      const roll=.083*Math.exp(-850*(t-.074)**2)
      const y=.492+dip+.023*Math.sin(48*t+q*3)-.193*edge**2+roll
        -.098*(Math.max(0,1-t*23)+Math.max(0,1-(1-t)*13))
      return [x,y,z]
    })
  }
  chaff(b,2.436,-.875,.558,.546,28)
  chaff(b,1.502,-1.689,.832,.278,23)
}

// The cloak is a loose native item. All of its folds and its clasp go
// away with it when picked up.
export function cloak(b,frame=2){
  b.shade(0,0,0,2.341,2.209)
  const dye=[0x6d7981,0x326447,0x875039][frame]
  const trim=[0x38434d,0x143a2a,0x6e3729][frame]
  const folds=(t,v)=>{
    const q=2*v-1,flare=.31+.373*t
    const x=(t-.5)*1.69+.053*Math.sin(q*5+t*6)
    const z=flare*q+.105*t+.043*Math.cos(t*12)
    const hood=Math.exp(-67*(t-.218)**2)
    const pleat=.068*Math.cos(10*q+3*t)+.044*Math.sin(19*q-2*t)
    const ridge=.028*Math.sin(19*t-3*q)+.042*Math.sin(13*t+4*q)
    const deep=.187+.211*hood+ridge+(1-hood)*pleat
    const y=.014+deep*(1-q**6)*(1-t**8)*(1-(1-t)**14)
    return [x,y,z]
  }
  for(const [left,right,tint] of [[0,.916,dye],[.916,.951,0xc69954],[.951,1,trim]]){
    fold(b,tint,left?2:b.near?32:12,b.near?32:14,(u,v)=>folds(left+u*(right-left),v))
  }
  if(b.near)fold(b,trim,32,32,(u,v)=>{
    const [x,y,z]=folds(u,1-v)
    return [x,.014+.014*(y-.014),z]
  })
  const [x,y,z]=folds(.22,.5)
  b.tower('forged',iron,x,y,z,.143,.044,.143)
  b.ring('brass',0xc5914e,x,y+.02,z,.124,.124,.126,0,half)
}

function trestle(b){
  b.shade(0,0,0,4.144,4.155)
  for(const s of sides){
    const x=s*1.054
    b.box('wood',ash,x,.775,0,.231,.197,2.691)
    b.box('wood',ash,x,.097,0,.312,.188,2.572)
    for(const t of sides){
      b.box('wood',0x945637,x,.436,t*.826,.207,.797,.263,0,-t*.494)
      b.block('forged',iron,x,.098,t*1.097,.33,.206,.073)
      b.box('wood',ash,x,.315,t*.502,.194,.196,.524)
    }
    b.box('wood',0x76442c,x,.315,0,.19,.296,.604)
    b.block('wood',0xab7249,x+s*.159,.336,0,.064,.335,.066)
  }
  b.box('wood',ash,0,.32,0,2.596,.141,.213)
  b.block('wood',0x482b21,0,.901,0,2.845,.075,2.802)
  for(let i=0;i<6;i++){
    const z=(i-2.5)*.478
    b.box('wood',[0x965f3b,0xa46e4c,0x865338,0x9d623a][i%4],0,.934,z,2.878,.132,.473)
    if(b.near)for(const s of sides)b.tower('forged',iron,s*1.049,.998,z,.042,.006,.042)
  }
}

// Frame three depicts a picked-over joint with a pale bone end.
// Model it separately from the table so clearing the table clears it too.
function scraps(b){
  b.shade(0,0,0,.88,.633)
  b.cylinder('iron',0xf4d7a7,.042,.058,0,.065,.551,.065,half)
  for(const s of sides)b.ball('iron',0xf0cfa1,.315,.054,s*.034,.103,.099,.078)
  b.ball('plaster',0x9e4e28,-.119,.094,0,.413,.204,.257,.033,.15)
  b.rock('plaster',0xab7245,.013,.064,0,.252,.125,.193,-.224)
  if(b.near)for(let i=0;i<10;i++){
    const a=i*2.41
    b.rock('iron',i%2?0x995429:0xc6995d,.32*Math.sin(a),.014,.193*Math.cos(a),.042,.029,.036,0,0,a)
  }
}

export function prisonProp(b,o,lights,daylight){
  const {shape,frame,x,y,z}=o
  if(x<880||x>895||y<1216||y>1231)return false
  if(prisonGrille(o))grille(b,o,daylight)
  else if(shape===415&&frame===3&&(z===5||z===7))scraps(b)
  else if(z!==5)return false
  else if(shape===879&&y===1225&&(x===889||x===894))gatePier(b,lights,x===889)
  else if(shape===869&&x===894&&y===1231)cellWall(b)
  else if(shape===1011&&frame===2&&x===883&&y===1221)pallet(b)
  else if(shape===633&&frame===1&&x===887&&y===1226)trestle(b)
  else if(shape===285&&frame===2)cloak(b)
  else {
    // Seal the bright pinholes where the rounded ends of two neighboring
    // wall stones meet. Keep the ordinary tower stonework around this core.
    if([869,871,879,899,904,909,910].includes(shape))
      b.block('stone',0x574f46,0,o.h*.25,0,Math.max(o.w,o.d),o.h*.5-.004,.676)
    return false
  }
  return true
}
