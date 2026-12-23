import {BufferGeometry,Float32BufferAttribute,PlaneGeometry} from './lib/three.module.min.js'
import {roofProfile} from './arch-roofs.js'
import {vineyard} from './arch-abbey-vines.js'

const sides=[-1,1],half=Math.PI/2
const oak=0x925f3c,walnut=0x583727,bronze=0xa16c3d,gold=0xdcaa58
const limestone=0xd3bda0,stone=0xad9a7d,slate=0x64685f,lead=0x493d35
const piers=[318,328,335,345]

// The Abbey's high hall is a single 8 x 12 sheet of slate modules. Line
// the four slopes from below, following the same hip as the survey mesh.
// Vertices run around the room in reverse order to face into the nave.
function lining(w,d,inset,rise) {
  const p=[],uv=[],x=w/2,z=d/2
  for(const s of sides){
    const eave=[s*x,0,s*z],ridge=[s*(x-inset),rise,0]
    const a=Math.hypot(z,rise),h=Math.hypot(inset,rise)
    p.push(...eave,-s*x,0,s*z,...ridge,-s*x,0,s*z,-s*(x-inset),rise,0,...ridge,
      ...eave,...ridge,s*x,0,-s*z)
    uv.push(w,0,0,0,w-inset,a,0,0,inset,a,w-inset,a,0,0,z,h,d,0)
  }
  const surface=new BufferGeometry()
  surface.setAttribute('position',new Float32BufferAttribute(p,3))
  surface.setAttribute('uv',new Float32BufferAttribute(uv,2))
  surface.computeVertexNormals()
  return surface
}

// A cut timber with a gold fillet along the intrados.
function rib(b,x,y,u,v,z,d,h) {
  const a=Math.atan2(v-y,u-x),len=Math.hypot(u-x,v-y)
  const cx=(x+u)/2,cy=(y+v)/2
  b.block('wood',walnut,cx,cy,z,len+.048,h,d,a)
  b.block('wood',oak,cx,cy,z,len+.036,h*.58,d+.064,a)
  b.block('brass',bronze,cx,cy,z,len+.02,.038,d+.084,a)
}

// Four pairs of native pillars carry the transverse timber arches. The
// southernmost pair lies under the sloping end of the hip, below the ridge.
function truss(b,ceiling) {
  const peak=ceiling(0)-.84
  const y=x=>peak-(peak-4.38)*(.64*x/14+.36*(x/14)**3)
  for(const s of sides){
    for(let i=0;i<8;i++){
      const x=i*1.75,u=x+1.75
      if(s>0)rib(b,x,y(x),u,y(u),0,.39,.44)
      else rib(b,-u,y(u),-x,y(x),0,.39,.44)
      b.block('wood',oak,s*(x+u)*.5,(ceiling(x)+ceiling(u))*.5-.082,0,
        Math.hypot(u-x,ceiling(x)-ceiling(u))+.05,.24,.42,s*Math.atan2(ceiling(u)-ceiling(x),u-x))
    }
    for(const x of [3.5,7,10.5,12.25]){
      const top=ceiling(x),low=y(x)
      b.block('wood',walnut,s*x,(top+low)/2,0,.218,top-low,.245)
      b.block('brass',bronze,s*x,low+.27,0,.247,.083,.278)
    }
  }
  b.tower('wood',walnut,0,peak+.253,0,.61,1.22,.61)
  b.tower('brass',gold,0,peak-.305,0,.7,.126,.7)
  b.ball('brass',bronze,0,peak-.437,0,.36,.4,.36)
  for(const s of sides){
    b.ring('brass',gold,0,peak+.007,s*.306,.46,.46,.25)
    b.ball('polished',0x795039,0,peak+.007,s*.308,.282,.282,.105)
  }
}

export function abbeyRoof(b,plan) {
  const {x,y,z,nx,ny}=plan
  if(x!==323||y!==307||z!==11||nx!==8||ny!==12)return false
  const {w,d,color,rise,hipped}=roofProfile(plan,false)
  if(!hipped)return false
  const a=w/2+.34,r=d/2+.34,inset=r*.87,end=a-inset
  b.origin(335.5,5.5,327.5,-half)
  b.hip(color,2*a,2*r,rise,inset)
  b.primitive(lining(2*a,2*r,inset,rise))('boards',0xb98961,0,.093,0,1,1,1)
  b.box('wood',walnut,0,rise+.19,0,2*end+.23,.23,.27)
  b.block('wood',walnut,0,rise-.032,0,2*end+.12,.3,.52)
  const run=Math.hypot(r,inset)
  for(const s of sides){
    b.block('wood',walnut,0,.033,s*(r-.3),2*a,.33,1.17)
    b.block('wood',walnut,s*(a-.3),.033,0,1.17,.33,2*r)
    b.block('brass',bronze,0,.001,s*(r+.299),2*a,.05,.034)
    b.block('brass',bronze,s*(a+.299),.001,0,.034,.05,2*r)
    for(const t of sides){
      b.block('wood',walnut,s*(a-inset*.5),rise*.5+.11,t*r*.5,
        .33,.35,Math.hypot(run,rise)+.08,0,Math.atan2(rise,run),Math.atan2(s*inset,t*r))
    }
    for(let j=1;j<=5;j++){
      const f=j/6
      b.block('wood',oak,0,rise*f+.036,s*r*(1-f),2*(a-inset*f),.159,.215)
      b.block('wood',oak,s*(a-inset*f),rise*f+.036,0,.215,.159,2*r*(1-f))
    }
  }
  for(const anchor of piers){
    const offset=Math.abs(anchor-328)
    b.origin(335.5,0,anchor-.5)
    truss(b,x=>5.59+rise*Math.min((r-x)/r,(a-offset)/inset))
  }
  return true
}

function column(b,upper,short) {
  // Retain the uninterrupted shaft where a pair of 687s is stacked.
  const end=short||upper
  b.cylinder('stone',limestone,0,1.25,0,1.115,2.5,1.115)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    b.cylinder('plaster',i%2?0xb7a387:limestone,Math.cos(a)*.53,1.25,Math.sin(a)*.53,
      .219,2.5,.219)
  }
  if(!upper){
    b.shade(0,0,0,3.68,3.68)
    b.box('stone',slate,0,.116,0,1.837,.232,1.837)
    b.tower('stone',stone,0,.316,0,1.86,.207,1.86,0,0,half/4)
    b.tower('plaster',limestone,0,.494,0,1.543,.176,1.543,0,0,half/4)
    b.ring('stone',stone,0,.61,0,1.416,1.416,.805,0,half)
  }
  if(end){
    b.cylinder('stone',stone,0,1.927,0,1.436,.13,1.436)
    b.tower('plaster',limestone,0,2.114,0,1.564,.248,1.564,0,0,half/4)
    b.tower('stone',stone,0,2.267,0,1.843,.119,1.843,0,0,half/4)
    b.box('stone',limestone,0,2.405,0,1.884,.164,1.884)
    if(!short)b.box('wood',walnut,0,2.691,0,1.594,.49,1.594)
    if(b.near)for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.ball('plaster',limestone,Math.sin(a)*.751,2.114,Math.cos(a)*.751,
        .173,.316,.212,0,.48,a)
    }
  }else{
    b.cylinder('stone',slate,0,2.451,0,1.356,.217,1.356)
    for(const y of [2.37,2.538])b.cylinder('brass',gold,0,y,0,1.386,.041,1.386)
  }
}

// The existing tall glazed bays are sandwiched between the lower wall
// and the slate eaves. Keep their full native depth, sill and daylight.
function tracery(b,fan) {
  const h=fan?1.5:3,step=1.107
  // The Abbey doors are seven lifts high. Their two transom windows
  // start on lift eight, leaving one lift for the stone lintel.
  if(fan){
    b.block('masonry',stone,0,-.25,0,4,.5,.913)
    b.block('plaster',limestone,0,-.423,0,4,.129,.977)
    b.block('stone',slate,0,-.32,0,4,.066,.98)
  }
  b.block('glass',0x935337,0,h*.5,0,3.71,h-.082,.064)
  for(const s of sides){
    b.box('stone',stone,s*1.859,h/2,0,.282,h,.886)
    b.box('plaster',limestone,s*1.703,h/2,0,.13,h,.615)
    b.box('stone',limestone,0,s<0?.08:h-.08,0,4,.16,1.014)
    b.block('stone',slate,0,s<0?.155:h-.155,0,3.683,.066,.665)
    b.block('plaster',stone,s*step/2,h/2,0,.118,h-.283,.474)
    b.block('brass',bronze,s*step/2,h/2,0,.058,h-.31,.51)
  }
  for(let i=-1;i<=1;i++){
    const x=i*step,top=h-.244,arch=fan?.34:.65
    b.block('glass',i?0xffc04c:0xffe198,x,h/2,0,step-.14,h-.43,.086)
    // A pointed stone hood over each light. The coloured quatrefoil
    // sits in a lead ring that is visible from both faces of the wall.
    for(const s of sides){
      b.block('forged',lead,x+s*.448,h/2,0,.045,h-.42,.166)
      for(let j=0;j<4;j++){
        const a=j/4,d=a+.25
        const xx=t=>x+s*.492*(1-t**1.6)
        const dx=xx(d)-xx(a)
        b.block('plaster',limestone,(xx(a)+xx(d))/2,top-arch*(1-a-.125),0,
          Math.hypot(dx,arch/4)+.027,.101,.412,Math.atan2(arch/4,dx))
      }
    }
    const mid=h*.494,r=fan?.258:.374
    b.cylinder('glass',i?0x648799:0xac353c,x,mid,0,r*2,.144,r*2,0,half)
    b.ring('forged',lead,x,mid,0,r*2.27,r*2.27,1.412)
    for(let j=0;j<4;j++){
      const a=j*half
      b.cylinder('glass',0xffcb5d,x+r*.451*Math.cos(a),mid+r*.451*Math.sin(a),0,
        r*.586,.158,r*.586,0,half)
    }
    b.cylinder('brass',gold,x,mid,0,r*.587,.182,r*.587,0,half)
    if(!fan)for(const s of sides)b.block('forged',lead,x,mid+s*.757,0,1.014,.041,.154)
  }
}

// Frame numbers encode the actual border of one continuous textile.
// Sample only the brocade's braid at an edge, leaving the field unbroken.
const braid=new PlaneGeometry()
const uv=braid.attributes.uv
for(let i=0;i<uv.count;i++)uv.setXY(i,.112+.776*uv.getX(i),.112*uv.getY(i))
function carpet(b,f) {
  b.panel('linen',0x923c27,0,.029,0,4,4,1,0,-half)
  const x=f%2?1:-1,z=f%4>1?1:-1
  const ribbon=b.primitive(braid)
  if(f<4||f===8||f===9){
    const s=f<4?z:f===8?-1:1
    ribbon('tapestry',0xffcf7d,0,.032,1.766*s,4,.468,1,0,-half)
  }
  if(f<4||f>9){
    const s=f<4?x:f===10?1:-1
    ribbon('tapestry',0xffcf7d,1.766*s,.032,f<4?-.234*z:0,f<4?3.532:4,.468,1,0,-half,half)
  }
  if(f>=4&&f<=7)b.panel('tapestry',0xffcf7d,-1.766*x,.032,-1.766*z,.468,.468,1,0,-half)
}

// Each of the four bread plates supports the separate loaf one lift up.
// Give the dish a foot instead of leaving the loaf suspended in midair.
function breadPlate(b){
  b.cylinder('polished',limestone,0,.046,0,.39,.083,.39)
  b.cylinder('brass',gold,0,.084,0,.344,.024,.344)
  b.cylinder('polished',limestone,0,.225,0,.177,.28,.177)
  b.tower('brass',gold,0,.262,0,.222,.049,.222)
  b.ball('polished',limestone,0,.401,0,.575,.151,.575)
  b.cylinder('polished',limestone,0,.468,0,.698,.064,.698)
  b.cylinder('brass',gold,0,.482,0,.708,.023,.708)
  b.shade(0,0,0,.94,.94)
}

export function abbeyProp(b,o,skylight,objects) {
  const {x,y,z,shape,frame}=o
  if(x<271||x>351||y<299||y>351)return false
  if(x<320)return vineyard(b,o,objects)
  if(shape===758&&z===0&&x>=327&&x<=347&&y>=319&&y<=343&&frame>=0&&frame<12){
    carpet(b,frame)
    return true
  }
  if(shape===717&&frame===1&&z===2&&(x===342||x===344)&&(y===338||y===340)){
    breadPlate(b)
    return true
  }
  if(shape===687&&frame===0){
    const short=(x===333||x===339)&&y===312&&z===0
    if(!short&&!((x===322||x===350)&&piers.includes(y)&&(z===0||z===5)))return false
    column(b,z===5,short)
    return true
  }
  const fan=shape===438&&y===351&&z===8&&((x===335&&frame===5)||(x===339&&frame===6))
  const tall=frame===0&&z===5&&(
    shape===512&&(x===320||x===351)&&[325,332,342,349].includes(y)||
    shape===508&&(y===304&&(x===331||x===343)||y===351&&(x===327||x===347)))
  if(fan||tall){
    skylight(o,o.h*.255)
    tracery(b,fan)
    return true
  }
  return false
}
