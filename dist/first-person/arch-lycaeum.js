import {gateArch,gatehouse,gateRecess} from './arch-details.js'

const pi=Math.PI,half=pi/2
const ivory=0xffe1ac,limestone=0xd9c19f,gold=0xeac069,bronze=0xa46b37
const leather=0x763138,slate=0x323e56,oak=0x603928,ink=0x272533
const sides=[-1,1]

// Four gateway slabs form a continuous walk around the sundial at lift 5.
// The original wall and crenellations define its outside edges.
function lycaeumGate(o){
  return o.shape===257&&o.z===4&&(
    o.frame===1&&o.y===1561&&(o.x===2723||o.x===2735)||
    o.frame===0&&o.x===2729&&(o.y===1555||o.y===1567))
}

// Fit the carved codex to the keystone below the edge of the walkway.
function codex(b){
  b.tower('brass',bronze,0,0,2.391,.31,.12,.31,0,half)
  b.tower('forged',leather,0,0,2.456,.3,.032,.3,0,half)
  b.ring('brass',gold,0,0,2.477,.267,.267,.138)
  for(const s of sides){
    const panel=(mat,c,y,z,w,h,d)=>b.box(mat,c,s*.063,y,z,w,h,d,s*.142)
    panel('brass',gold,-.012,2.489,.132,.161,.052)
    panel('forged',leather,-.012,2.522,.121,.15,.035)
    panel('plaster',0xc08d50,-.005,2.549,.113,.132,.052)
    panel('polished',ivory,.002,2.583,.11,.122,.03)
    for(let i=0;i<6;i++){
      const y=-.036+i*.015
      const x=s*(.062-.14*(y-.002))
      b.block('brass',i===5?leather:bronze,x,y,2.6,i%3?.081:.06,i===5?.008:.004,.005,s*.142)
    }
    b.foliage('brass',gold,s*.143,-.004,2.518,.028,.055,.047)
  }
  b.block('forged',leather,.012,-.074,2.612,.017,.075,.011,-.08)
  b.foliage('brass',gold,0,.112,2.512,.046,.084,.079)
}

function lamp(b,x,y,z){
  b.tower('flame',0xffdc91,x,y,z,.282,.438,.282,0,0,pi/8)
  for(const s of sides){
    b.tower('brass',bronze,x,y+s*.221,z,.419,.069,.419)
    b.tower('brass',gold,x,y+s*.253,z,.347,.041,.347)
    b.cone('forged',slate,x,y+s*.333,z,.316,.142,.316,s<0?pi:0)
    b.ball('brass',gold,x,y+s*.41,z,.081,.085,.081)
  }
  for(let i=0;i<6;i++){
    const a=i*pi/3
    b.block('forged',ink,x+.14*Math.sin(a),y,z+.14*Math.cos(a),.026,.462,.031,0,0,a)
  }
  for(const yaw of [0,half])b.panel('aura',0xffdb9a,x,y,z,1.84,1.84,1,0,0,yaw)
}

function pier(b,s,lights){
  // Recess the column and lantern into the two-tile pier. The next
  // tile east is a walkable approach from the courtyard.
  const px=s*2.62,lx=s*3.4
  b.cylinder('plaster',ivory,px,1.26,2.04,.342,2.4,.342)
  for(const y of [.085,.3,2.203,2.383]){
    b.tower('brass',y<.2||y>2.3?slate:bronze,px,y,2.04,.43,.169,.43)
  }
  b.box('wood',oak,lx,1.391,2,.761,2.121,.12)
  b.box('forged',slate,lx,1.391,2.061,.612,1.956,.04)
  lamp(b,lx,1.559,2.05)
  lights.push(b.point(lx,1.56,2.46))
}

function entrance(b,o,lights){
  const x=o.x-1.5,z=o.y-1.5,yaw=o.frame?half:0
  b.origin(x,2,z,yaw)
  gatehouse(b)
  // Only the west arch leads into the library.
  if(o.x!==2723)return
  b.origin(x,0,z,yaw)
  const ceiling=2+gateRecess
  b.box('wood',oak,0,ceiling-.01,0,3.997,.056,3.978)
  for(let i=-2;i<=2;i++){
    b.block('brass',bronze,i*.879,ceiling-.048,0,.043,.038,3.966)
    b.block('brass',bronze,0,ceiling-.051,i*.879,3.964,.038,.042)
  }
  for(const s of sides){
    pier(b,s,lights)
    // Wall lamps flank the centre of the vault. Their brackets remain
    // east of the moving door's hinge and clear the full walking route.
    b.box('forged',slate,s*1.996,1.387,0,.044,.94,.388)
    b.block('brass',bronze,s*1.922,1.786,0,.15,.069,.08)
    lamp(b,s*2.015,1.35,0)
    lights.push(b.point(s*1.36,1.349,0))
  }
  gateArch((i,x,y,w,roll)=>{
    b.box('brass',i%2?bronze:slate,x,2+y,2.307,w-.013,.177,.078,roll)
    b.foliage('brass',gold,x,2+y,2.352,.097,.14,.061,roll)
  })
  b.origin(x,2.33,z,yaw)
  codex(b)
}

const bindings=[0x9a382a,0x202849,0x125047,0x4b2823,0xa15e33,0x49562c,0x371832,0x74391e]

// These are enclosed wall cabinets, not the loose books on the podium
// or the browsable shelves upstairs. Keep every moving wall unadorned.
function cabinet(b,o,lights){
  const north=o.y===1556
  b.origin(o.x-1.5,0,o.y,north?0:pi)
  let seed=o.x*347+o.y
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  b.box('wood',oak,0,1.226,.447,3.866,2.402,.179)
  b.block('iron',0x231914,0,1.312,.542,3.538,1.759,.039)
  for(const y of [.233,2.306]){
    b.block('boards',0x77442d,0,y,.553,3.661,.192,.169)
    b.block('brass',bronze,0,y,.646,3.673,.03,.026)
  }
  for(const x of [-1.797,0,1.797]){
    b.box('wood',oak,x,1.248,.622,.196,2.26,.207)
    b.block('brass',bronze,x,1.284,.732,.036,1.949,.017)
    for(const y of [.231,2.302])b.box('wood',0x98613d,x,y,.638,.281,.147,.266)
  }
  for(let i=0;i<=4;i++){
    const base=.434+i*.432
    b.block('wood',oak,0,base,.603,3.582,.058,.167)
    b.block('brass',bronze,0,base-.024,.691,3.536,.017,.011)
    if(i===4)break
    for(const s of sides){
      let x=.122
      while(x<1.554){
        const w=.085+.108*random(),h=.233+.131*random(),u=s*(x+w/2)
        const c=bindings[Math.floor(random()*bindings.length)],finish=random()
        b.block('linen',c,u,base+.031+h/2,.61,w-.008,h,.108)
        if(b.near){
          const trim=finish>.42?gold:bronze
          const ribbon=(y,w,h)=>b.panel('brass',trim,u,base+y,.666,w,h)
          ribbon(h-.018,w*.87,.011)
          ribbon(.073,w*.87,.013)
          if(finish>.6)ribbon(h+.005,w*.87,.008)
          if(w>.136)b.panel('brass',trim,u,base+h*.5+.018,.667,.051,.051,1,pi/4)
          else if(finish<.48)ribbon(h-.057,w*.54,.017)
        }
        x+=w
      }
    }
  }
  for(const s of sides){
    b.panel('caseGlass',0x665847,s*.894,1.296,.702,1.593,1.74,1)
    b.tower('brass',gold,s*.147,1.286,.756,.073,.068,.074,0,half)
  }
  b.block('brass',bronze,0,2.446,.796,.053,.068,.334)
  lamp(b,0,2.033,.891)
  lights.push(b.point(0,1.886,1.244).concat(2.68))
  // The ceiling and runner stop at the ends of the entry hall. Span
  // the gap between cabinets without cutting through either door.
  if(north){
    b.block('wood',oak,-1.79,2.452,3.5,.239,.167,6.104)
    b.block('brass',bronze,-1.79,2.365,3.5,.049,.02,5.892)
  }
  b.origin(o.x-1.5,0,o.y)
}

function runner(b){
  b.origin(2707,0,1559.5)
  b.block('linen',0x722e37,0,.014,0,22.92,.02,2.829)
  for(const side of sides){
    b.block('linen',0x343049,0,.026,1.213*side,22.908,.008,.252)
    for(const z of [1.056,1.345])b.block('linen',0xe6b975,0,.03,z*side,22.89,.009,.034)
    for(let i=-22;i<=22;i++){
      b.foliage('linen',i%2?0xe9b670:0xaa683e,i*.503,.037,1.207*side,.243,.014,.148)
    }
  }
  for(let i=-5;i<=5;i++){
    b.foliage('linen',0xb16243,i*2,.03,0,1.73,.012,1.39)
    b.foliage('linen',0x79343a,i*2,.041,0,1.474,.011,1.157)
    b.foliage('linen',0xd3a670,i*2,.051,0,.131,.01,.557)
    b.foliage('linen',0xd3a670,i*2,.052,0,.682,.01,.153)
  }
}

function sundial(b){
  b.shade(0,0,0,1.46,1.46)
  b.tower('plaster',limestone,0,.567,0,.42,1.087,.42)
  for(const [y,d,h,c] of [[.101,.863,.198,slate],[.247,.651,.111,bronze],[.323,.538,.081,ivory],
    [.921,.566,.122,ivory],[1.012,.749,.097,bronze],[1.126,.99,.144,slate],[1.208,.939,.067,gold]]){
    b.cylinder('brass',c,0,y,0,d,h,d)
  }
  b.cylinder('forged',slate,0,1.246,0,.856,.024,.856)
  for(let i=-6;i<=6;i++){
    const a=i*pi/12
    b.block('brass',gold,.301*Math.sin(a),1.27,-.301*Math.cos(a),.019,.014,i%3?.157:.202,0,0,-a)
  }
  b.triangle('brass',gold,0,1.258,0,.595,.236,1,0,0,half)
  b.triangle('brass',gold,0,1.258,0,.595,.236,1,0,0,-half)
}

export function lycaeumProp(b,o,lights){
  if(lycaeumGate(o))entrance(b,o,lights)
  else if(o.shape===284&&o.x===2728&&o.y===1560&&o.z===0)sundial(b)
  else if(o.shape===483&&o.frame===1&&o.x===2711&&o.y===1550&&o.z===2&&!o.h){
    // The flat dining rug shares the chair's top lift in the source map.
    // Draw the usual fabric on the bare floor beneath the chair.
    b.origin(o.x-(o.w-1)/2,0,o.y-(o.d-1)/2)
    return false
  }
  else if(o.shape===253&&o.z===0&&(o.y===1556||o.y===1563)&&[2699,2703,2707,2712,2718].includes(o.x)){
    if(o.x===2707&&o.y===1556)runner(b)
    cabinet(b,o,lights)
    return false // Draw the native wall behind the case.
  }
  else return false
  return true
}
