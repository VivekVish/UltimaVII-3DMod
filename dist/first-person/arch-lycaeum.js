import {gateMasonry} from './arch-details.js'

const pi=Math.PI,half=pi/2
const ivory=0xffe1ac,limestone=0xd9c19f,gold=0xeac069,bronze=0xa46b37
const leather=0x763138,slate=0x323e56,oak=0x603928,ink=0x272533
const sides=[-1,1]

// A carved codex on the outer keystone. The splayed folios are relief,
// distinct from the readable volumes inside the library.
function codex(b){
  b.tower('brass',bronze,0,2.55,2.391,1.32,.19,1.32,0,half)
  b.tower('forged',leather,0,2.55,2.497,1.23,.063,1.23,0,half)
  b.ring('brass',gold,0,2.55,2.533,1.089,1.089,.281)
  for(const s of sides){
    const panel=(mat,c,y,z,w,h,d)=>b.box(mat,c,s*.258,y,z,w,h,d,s*.142)
    panel('brass',gold,2.503,2.557,.537,.658,.106)
    panel('forged',leather,2.503,2.625,.492,.612,.072)
    panel('plaster',0xc08d50,2.532,2.681,.462,.536,.107)
    panel('polished',ivory,2.558,2.751,.448,.497,.06)
    for(let i=0;i<6;i++){
      const y=2.402+i*.062
      const x=s*(.251-.14*(y-2.558))
      b.block('brass',i===5?leather:bronze,x,y,2.785,i%3?.328:.243,i===5?.032:.014,.01,s*.142)
    }
    b.foliage('brass',gold,s*.582,2.534,2.616,.114,.223,.095)
  }
  b.block('forged',leather,.047,2.25,2.81,.067,.304,.023,-.08)
  b.foliage('brass',gold,0,3.006,2.603,.186,.34,.162)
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

function tower(b,s,lights){
  const x=s*3.55
  // Two reading bays above the native gate piers. The octagonal drums
  // and copper courses follow the footprint of the former watch rooms.
  const course=(mat,c,y,d,h)=>b.tower(mat,c,x,y,0,d,h,d,0,0,pi/8)
  course('masonry',limestone,3.94,3.68,2.87)
  for(const [y,d,h,c] of [[2.62,4.03,.23,ivory],[2.79,4.06,.13,slate],[2.92,3.93,.18,bronze],
    [5.11,3.84,.15,ivory],[5.25,3.99,.19,slate],[5.4,4.14,.11,gold]]){
    course(c===ivory?'plaster':'brass',c,y,d,h)
  }
  for(let i=0;i<8;i++){
    const a=i*pi/4
    const bay=(fn,mat,c,h,r,w,len,d)=>fn(mat,c,x+r*Math.sin(a),h,r*Math.cos(a),w,len,d,0,0,a)
    bay(b.block,'wood',oak,3.95,1.738,.91,1.811,.171)
    bay(b.block,'glass',0xeac894,3.803,1.841,.668,1.303,.071)
    bay(b.block,'brass',bronze,3.81,1.901,.051,1.36,.061)
    bay(b.block,'brass',bronze,4.043,1.898,.673,.059,.062)
    bay(b.ring,'brass',gold,4.646,1.861,.468,.472,.301)
    bay(b.foliage,'flame',0xffc476,4.65,1.866,.251,.319,.103)
    bay(b.block,'plaster',ivory,3.061,1.83,1.097,.121,.376)
  }
  b.spire('shake',slate,x,7.126,0,4.382,3.417,4.382,0,0,pi/8)
  for(let i=0;i<8;i++){
    const a=(i+.5)*pi/4
    b.block('brass',bronze,x+1.102*Math.sin(a),7.126,1.102*Math.cos(a),.079,.097,4.129,0,.999,a)
  }
  b.tower('brass',bronze,x,8.78,0,.193,1.19,.193)
  b.ball('brass',gold,x,8.84,0,.363,.375,.363)
  b.spire('brass',gold,x,9.297,0,.194,.813,.194)
  // Fluted columns and glazed lanterns face the court, outside the lane.
  for(const k of [-1,1]){
    const px=x+k*.893
    b.cylinder('plaster',ivory,px,1.34,2.179,.342,2.272,.342)
    for(const y of [.21,.412,2.203,2.383]){
      b.tower('brass',y<.3||y>2.3?slate:bronze,px,y,2.18,.488,.169,.488)
    }
  }
  // Set the light inboard of the adjacent, perpendicular gate's banner.
  const lx=x-s*.371
  b.box('wood',oak,lx,1.391,2.148,.761,2.121,.158)
  b.box('forged',slate,lx,1.391,2.244,.612,1.956,.09)
  b.block('brass',bronze,lx,1.981,2.456,.081,.074,.462)
  lamp(b,lx,1.559,2.642)
  lights.push(b.point(lx,1.56,2.989))
}

function entrance(b,lights){
  // Match gateOccluders exactly, including the vault at the inner door.
  // Lift four is the underside of the deck, not the base of the piers.
  b.origin(2721.5,2,1559.5,half)
  gateMasonry(b.box)
  b.origin(2721.5,0,1559.5,half)
  b.box('masonry',limestone,0,2.25,0,4,.5,4)
  b.box('plaster',ivory,0,2.446,0,4.11,.164,4.12)
  b.box('wood',oak,0,2.021,0,3.997,.069,3.978)
  for(let i=-2;i<=2;i++){
    b.block('brass',bronze,i*.879,1.98,0,.043,.052,3.966)
    b.block('brass',bronze,0,1.978,i*.879,3.964,.053,.042)
  }
  for(const s of sides){
    tower(b,s,lights)
    // Wall lamps flank the centre of the vault. Their brackets remain
    // east of the moving door's hinge and clear the full walking route.
    b.box('forged',slate,s*1.949,1.387,0,.181,.94,.388)
    b.block('brass',bronze,s*1.787,1.786,0,.413,.069,.08)
    lamp(b,s*1.754,1.35,0)
    lights.push(b.point(s*1.36,1.349,0))
    for(const t of sides){
      b.box('plaster',ivory,s*2.032,3.629,t*1.849,.358,2.32,.359)
      for(const y of [2.71,4.66])b.box('brass',bronze,s*2.032,y,t*1.849,.444,.157,.476)
    }
  }
  // Tall open loggia across the upper landing. Both native doors can
  // still swing and the overhead passage has no suspended portcullis.
  for(let i=-9;i<=9;i++){
    const angle=i*pi/19
    const x=Math.sin(angle)*2.055,y=4.636+Math.cos(angle)*2.055
    b.block('masonry',limestone,x,y,0,.382,.461,3.793,-angle)
    b.block('shake',slate,x*1.127,4.636+(y-4.636)*1.127,0,.456,.101,4.16,-angle)
    for(const s of sides){
      b.box('plaster',i%2?limestone:ivory,x,y,s*1.941,.327,i?.46:.666,.406,-angle)
      b.block('brass',bronze,x*.904,4.636+(y-4.636)*.904,s*2.151,.311,.067,.076,-angle)
    }
  }
  for(let i=-7;i<=7;i++){
    const a=i*.19
    const w=.19*Math.hypot(2.13*Math.cos(a),1.05*Math.sin(a))
    const roll=-Math.atan(.493*Math.tan(a))
    b.box('brass',i%2?bronze:slate,2.13*Math.sin(a),1.08+1.05*Math.cos(a),2.307,w-.013,.177,.078,roll)
    b.foliage('brass',gold,2.13*Math.sin(a),1.08+1.05*Math.cos(a),2.352,.097,.14,.061,roll)
  }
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
  if(o.shape===257&&o.frame===1&&o.x===2723&&o.y===1561&&o.z===4)entrance(b,lights)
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
