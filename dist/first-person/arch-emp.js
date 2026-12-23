import {CylinderGeometry} from './lib/three.module.min.js'
import {wovenParts} from './arch-emp-weave.js'

const half=Math.PI*.5, tau=Math.PI*2, sides=[-1,1]
const bark=0x62432d, heart=0x9d6440, willow=0xc0935c, flax=0xe5ba7b, coffee=0x493023
const dye=[0x286c64,0x9b3d23,0x445381,0x667537]
const sapling=new CylinderGeometry(.42,.5,1,6,1,true)
const knot=new CylinderGeometry(.5,.5,1,8,1,true)
const tile=(x,y)=>y*4096+x
// North-west sprite of each of the four 8 x 8 decks in U7IREG1B/1C.
// These are decorative finishes on the existing platforms. Leave the
// walkable geometry, pick targets and any loose items to the game.
const sites=[[1028,563],[1012,555],[1051,516],[996,595]]

function pole(b){
  const stick=b.primitive(sapling)
  return (color,a,c,width)=>{
    const [x,y,z]=a,dx=c[0]-x,dy=c[1]-y,dz=c[2]-z
    const span=Math.hypot(dx,dz)
    stick('wood',color,x+dx/2,y+dy/2,z+dz/2,width,Math.hypot(span,dy),width,
      0,Math.atan2(span,dy),Math.atan2(dx,dz))
  }
}

// A little amber seed lantern. The shade is enclosed by bent ribs and
// suspended from the truss, with a tassel tied through its bottom collar.
function seedLamp(b,stick,lights,x,y,z,top,accent,lit){
  stick(coffee,[x,y+.17,z],[x,top,z],.036)
  b.tower('flame',0xffac44,x,y,z,.25,.293,.25)
  for(const s of sides){
    b.tower('wood',accent,x,y+s*.164,z,.299,.073,.299)
    b.tower('wood',bark,x,y+s*.214,z,.154,.049,.154)
  }
  for(let i=0;i<6;i++){
    const u=Math.sin(i*tau/6),v=Math.cos(i*tau/6)
    for(const s of sides)
      stick(willow,[x+u*.133,y+s*.164,z+v*.133],[x+u*.172,y,z+v*.172],.031)
  }
  b.cone('linen',accent,x,y-.32,z,.08,.187,.08)
  for(const a of [0,half,2*half,3*half])b.panel('aura',0xffffff,x,y,z,1.12,1.12,1,0,0,a)
  if(lit)lights.push(b.point(x,y-.09,z))
}

function floor(b,kind,cloth){
  b.block('wood',coffee,0,-.285,0,8,.276,8)
  for(let i=0;i<20;i++){
    const z=(i-9.5)*.4, seam=1.25*Math.sin(i*4.23+kind)
    for(const s of sides){
      const w=4-seam*s
      b.block('boards',[0x996747,0xb68456,0xbe9165,0xab7650][(i*5+s+1+kind)%4],
        seam+s*w/2,-.079,z,w-.015,.148,.392)
    }
  }
  cloth.mat('linen',0xffffff,0,0,0,1,1,1)
}

function trusses(b,stick,wrap,cloth,kind){
  cloth.roof('straw',0xffffff,0,0,0,1,1,1)
  // In the hollow of the thatch, radial ribs run from the high woven
  // collar at the trunk to the eaves. The corners rise above the crossbeam.
  for(let i=0;i<16;i++){
    const a=tau*i/16,x=Math.sin(a),z=Math.cos(a)
    const swell=1/(x**4+z**4)**.25-1
    const start=[x*.48,4.43+.13*(kind-1),z*.48]
    const mid=[x*2.13,3.14+.074*(kind-1),z*2.13]
    const bend=[x*3.6,2.565+.4*swell,z*3.6]
    const end=[x*4.73*(1+.96*swell),2.47+1.47*swell,z*4.73*(1+.96*swell)]
    stick(bark,start,mid,.19)
    stick(heart,mid,bend,.164)
    stick(heart,bend,end,.128)
    if(i%2)continue
    const u=2.69*Math.sin(a+tau/8),v=2.69*Math.cos(a+tau/8)
    stick(willow,[2.69*x,2.876+.058*(kind-1),2.69*z],[u,2.876+.058*(kind-1),v],.087)
  }
  // Suspend a hoop from the rafters, leaving room for the trunk to lean
  // either way. The tree renderer independently rotates each trunk.
  for(let i=0;i<16;i++){
    const a=i*tau/16, x=Math.sin(a),z=Math.cos(a)
    const u=Math.sin(a+tau/16),v=Math.cos(a+tau/16)
    const hook=[1.35*x,2.45,1.35*z]
    stick(heart,hook,[1.35*u,2.45,1.35*v],.104)
    stick(flax,[1.35*x,2.522,1.35*z],[1.35*u,2.522,1.35*v],.032)
    if(i%2)continue
    stick(willow,hook,[1.35*x,3.81+.085*(kind-1),1.35*z],.048)
    wrap('wood',flax,1.35*x,2.517,1.35*z,.087,.194,.087)
    if(b.near){
      const point=[x*1.37,2.25,z*1.37]
      stick(dye[kind],hook,point,.063)
      b.cone('linen',dye[kind],point[0],2.26,point[2],.105,.232,.105)
      b.tower('wood',flax,point[0],2.31,point[2],.074,.043,.074)
    }
  }
  for(const band of [0,.078,.142]){
    wrap('wood',band===.078?coffee:willow,0,-1.445+band,0,1.918,.08,1.918)
  }
  for(const s of sides)for(const t of sides){
    // The branch forks beneath each corner. Its lowest point stays
    // over the solid central trunk instead of crossing the ground path.
    const toe=[s*.28,-1.44,t*.28],join=[s*1.67,-.97,t*1.67]
    stick(bark,toe,join,.43)
    stick(heart,join,[s*3.87,-.32,t*3.87],.327)
    stick(heart,join,[s*1.98,-.36,t*3.56],.149)
    stick(heart,join,[s*3.56,-.36,t*1.98],.149)
    const a=Math.atan2(s,t)
    for(const f of [.38,.76]){
      const x=.28+3.59*f,y=-1.44+1.12*f
      wrap('wood',flax,s*x,y,t*x,.43,.194,.43,0,half-.22,a)
      wrap('wood',bark,s*x,y,t*x,.44,.044,.44,0,half-.22,a)
    }
    b.tower('wood',bark,3.89*s,1.316,3.89*t,.228,3.52,.228)
    for(const y of [.14,1.045,2.164,2.56,2.71]){
      wrap('wood',y===2.56?dye[kind]:flax,3.89*s,y,3.89*t,.245,.125,.245)
    }
  }
}

function railing(b,stick,wrap,cloth,kind,side,access,lights){
  const accent=dye[kind]
  b.block('wood',bark,0,-.27,3.964,8.08,.511,.167)
  b.block('wood',willow,0,-.116,4.052,8.08,.075,.036)
  b.block('wood',heart,0,2.483,3.89,7.91,.204,.195)
  // Plane of the woven panel behind the laced saplings, below eye height.
  const open=i=>{
    if(i<0||i>=8)return true
    const [x,,z]=b.point(i-3.5,0,4.5)
    return access.has(tile(Math.round(x),Math.round(z)))
  }
  for(let i=0;i<=8;i++){
    const x=i-4
    if(open(i)&&open(i-1))continue
    if(i!==0&&i!==8){
      b.tower('wood',heart,x,.548,3.892,.111,1.17,.111)
      wrap('wood',flax,x,1.023,3.892,.144,.118,.144)
      if(b.near)wrap('wood',accent,x,1.017,3.892,.148,.052,.148)
    }
    if(open(i))continue
    stick(heart,[x,1.018,3.89],[x+1,1.018,3.89],.102)
    stick(willow,[x,.854,3.89],[x+1,.854,3.89],.056)
    stick(bark,[x,.198,3.89],[x+1,.198,3.89],.084)
    const hanging=(i+kind+side)%4===1||i===0||i===7
    if(hanging){
      cloth.panel('linen',0xffffff,x+.5,0,3.89,1,1,1)
    }else{
      for(const s of sides){
        stick(willow,[x+.5+s*.435,.184,3.89],[x+.5,.863,3.898+s*.018],.06)
        stick(heart,[x+.5+s*.432,.866,3.86],[x+.5,.205,3.861+s*.018],.048)
      }
    }
    if(b.near){
      for(const t of [-.35,0,.35]){
        b.block('wood',flax,x+.5+t,-.222,4.08,.024,.107,.028,.62)
        b.block('wood',flax,x+.5+t,-.3,4.08,.024,.107,.028,-.62)
      }
    }
    if((i+side+kind)%5===2||i===(side%2?7:0)){
      const h=.96+.29*Math.sin(2*side+i+kind)
      const tuft=[x+.5,.004,4.073,.98,h,1,Math.sin(i*3+side)*.095,-.13]
      cloth.leaves('treeLeaf',0xffffff,...tuft)
      cloth.stems('wood',0xffffff,...tuft)
    }
  }
  for(const s of sides){
    // Knee brace opening away from the corner upright.
    const joint=[3.55*s,2.086,3.899]
    stick(heart,[3.894*s,1.57,3.898],joint,.163)
    stick(heart,joint,[2.74*s,2.478,3.89],.144)
    stick(willow,[3.864*s,2.155,3.89],[3.37*s,2.478,3.891],.082)
  }
  const lampSide=kind%2?1:-1
  // Lamps are fixed above the railing, never in a ladder opening.
  const clear=x=>!open(x+3.5)
  const position=[lampSide*2.5,-lampSide*2.5,.5,-.5,1.5].find(clear)
  if(position!=null)seedLamp(b,stick,lights,position,1.84,3.866,2.435,accent,side%2===kind%2)
  if(side%2===kind%2){
    const lower=[-lampSide*2.5,lampSide*2.5,-.5,.5,-1.5].find(clear)
    if(lower!=null)seedLamp(b,stick,lights,lower,-.952,3.78,-.318,accent,true)
  }
}

// The native rope ladders have full-width, solid treads. Tie the lighting
// and woven trim to the existing side posts, outside the two walking lanes.
function approach(b,o,kind,stick,wrap,lights){
  const across=o.shape===714
  b.origin(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2,across?-half:0)
  const downhill=across?-1:o.frame?-1:1
  const accent=dye[kind],tall=kind%2?1:-1
  for(const s of sides){
    const x=s*.891
    wrap('linen',accent,x,1.18,0,.135,.12,.135)
    if(o.z)continue
    const height=tall===s?2.4:1.62
    b.tower('wood',heart,x,height/2,0,.173,height,.173)
    for(const level of [.34,1.26,height-.11]){
      wrap('wood',bark,x,level,0,.202,.187,.202)
      wrap('linen',accent,x,level,0,.21,.095,.21)
      wrap('wood',flax,x,level+.058,0,.209,.022,.209)
    }
    b.cone('wood',willow,x,height+.114,0,.19,.263,.19)
    if(tall===s){
      const a=s*1.592
      stick(heart,[x,2.25,0],[a+.112*s,2.316,0],.112)
      stick(bark,[x,1.913,0],[a-.194*s,2.296,0],.084)
      seedLamp(b,stick,lights,a,1.786,0,2.326,accent,true)
    }else{
      for(let i=0;i<3;i++){
        const u=x+s*(.09+.083*i),v=.68+.11*Math.cos(i*4)
        stick(flax,[x,1.29,0],[u,v,.051*downhill],.021)
        b.cone('linen',i===1?flax:accent,u,v,.051*downhill,.082,.22,.082)
      }
    }
  }
}

// Render the roof and floor as a whole only when all four native
// quarters are available. Partial chunks retain their normal geometry.
export function empHouses(b,objects,state,access,lights){
  if(state?.map||state?.dungeon)return
  const nest=objects.filter(o=>o.shape===816&&o.z===7&&o.w===4&&o.d===4)
  if(!nest.length)return
  const drawn=new Set(),stick=pole(b),wrap=b.primitive(knot)
  for(const [kind,[x,y]] of sites.entries()){
    const pieces=[0,1,2,3].map(i=>nest.find(o=>o.frame===i&&o.x===x+(i&1)*4&&o.y===y+(i&2)*2))
    if(!pieces.every(Boolean))continue
    for(const part of pieces)drawn.add(part)
    b.origin(x+.5,4,y+.5)
    const cloth=wovenParts(b,kind,dye[kind])
    floor(b,kind,cloth)
    trusses(b,stick,wrap,cloth,kind)
    for(let side=0;side<4;side++){
      b.origin(x+.5,4,y+.5,half*side)
      railing(b,stick,wrap,cloth,kind,side,access,lights)
    }
    for(const o of objects){
      if(o.shape!==705&&o.shape!==714)continue
      if(Math.abs(o.x-x-.5)<=11.5&&Math.abs(o.y-y-.5)<=11.5)
        approach(b,o,kind,stick,wrap,lights)
    }
  }
  return drawn
}
