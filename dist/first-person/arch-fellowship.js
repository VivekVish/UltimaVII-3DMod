import {TorusGeometry,CylinderGeometry} from './lib/three.module.min.js'
import {chair,hanging,icon,lectern,pendant,pillar} from './arch-retreat.js'
import {galleryCurtain} from './arch-museum.js'

const sides=[-1,1],half=Math.PI/2
const walnut=0x5b3325,oak=0x915333,bronze=0xb1793c,gold=0xf4ca7c
const silver=0xd4daea,wine=0x531126,red=0x9e2531,iron=0x3e3030

// Keep the approach to each seat clear. The back of the Retreat's
// chair faces south in frame four and turns with the native seat.
function seat(b,{x,y,frame}){
  b.origin(x,0,y,-half*(frame-4))
  chair(b)
  b.block('linen',wine,0,.831,.389,.529,.407,.018)
  pendant(b,.929,.402,.26)
  if(!b.near)return
  for(const s of sides){
    b.block('brass',bronze,0,.827+s*.201,.405,.538,.026,.016)
    for(const t of sides)b.tower('brass',gold,s*.223,.827+t*.144,.409,.036,.018,.036,0,half)
  }
}

// A crown of little lanterns under a timber rose. Anchor the stem
// inside the recessed ceiling, above both the ties and the wall plate.
function corona(b,lights,x,y,large=false){
  b.origin(x,0,y)
  const n=large?10:6,r=large?.691:.407
  const edge=2*r*Math.sin(Math.PI/n),apothem=r*Math.cos(Math.PI/n)
  b.tower('wood',walnut,0,2.953,0,.654,.119,.654)
  b.tower('brass',bronze,0,2.875,0,.386,.075,.386)
  b.tower('forged',iron,0,2.651,0,.058,.422,.058)
  b.tower('brass',gold,0,2.524,0,.179,.073,.179)
  b.ball('flame',0xffdc85,0,2.394,0,.273,.267,.273)
  b.tower('brass',bronze,0,2.289,0,.222,.051,.222)
  b.rock('polished',red,0,2.236,0,.119,.109,.119)
  for(let i=0;i<n;i++){
    const a=4*half*i/n,j=a+Math.PI/n,u=r*Math.sin(a),v=r*Math.cos(a)
    const rail=(c,h,w)=>b.block('brass',c,apothem*Math.sin(j),h,apothem*Math.cos(j),edge+.02,w,.041,0,0,j)
    rail(bronze,2.327,.068)
    b.tower('brass',gold,u,2.359,v,.172,.053,.172)
    b.ball('flame',0xffcf7b,u,2.461,v,.126,.193,.126)
    b.spire('brass',bronze,u,2.593,v,.189,.133,.189)
    if(!b.near)continue
    rail(gold,2.303,.016)
    b.block('brass',bronze,.5*u,2.554,.5*v,.026,.026,Math.hypot(.42,r),0,Math.atan(.42/r),a)
    b.block('brass',bronze,.5*u,2.306,.5*v,.026,.026,r,0,-.062,a)
    for(const s of sides)b.block('forged',iron,u+s*.059*Math.cos(a),2.462,v-s*.059*Math.sin(a),.014,.166,.014)
  }
  lights.push(b.point(0,1.953,0))
}

// The four-tile casement keeps its usual glass and daylight. Set the
// silver badge on the inside, between the two fluted double columns.
function tracery(b){
  b.origin(823.5,0,1312.639)
  for(const s of sides){
    b.box('wood',walnut,s*1.979,1.169,0,.136,2.267,.162)
    b.block('brass',bronze,s*.316,2.147,0,.023,.519,.026)
    for(const h of [.146,.995,2.325])b.tower('brass',gold,s*1.979,h,0,.208,.067,.214)
  }
  b.box('wood',walnut,0,2.357,0,4.12,.13,.181)
  b.block('brass',gold,0,2.307,.097,4.107,.021,.013)
  b.cylinder('brass',bronze,0,1.658,0,1.148,.069,1.148,0,half)
  b.cylinder('polished',wine,0,1.658,.041,1.028,.026,1.028,0,half)
  b.ring('brass',gold,0,1.658,.055,1.145,1.145,.109)
  b.triangle('brass',bronze,0,1.891,.061,.755,.654,1,Math.PI)
  pendant(b,1.865,.071,.662)
  if(b.near)for(let i=0;i<24;i++){
    const a=i*half/6
    b.block('brass',gold,.532*Math.sin(a),1.658+.532*Math.cos(a),.087,.034,.034,.032,Math.PI/4-a)
  }
}

function runner(b,x,z,w,d,closed=false){
  b.origin(x,0,z)
  b.panel('linen',wine,0,.013,0,w,d,1,0,-half)
  for(const s of sides){
    b.panel('linen',bronze,s*(w*.5-.119),.015,0,.149,d,1,0,-half)
    b.panel('linen',gold,s*(w*.5-.285),.017,0,.033,d,1,0,-half)
    if(closed){
      b.panel('linen',bronze,0,.016,s*(d*.5-.119),w-.226,.149,1,0,-half)
      b.panel('linen',gold,0,.018,s*(d*.5-.285),w-.561,.033,1,0,-half)
    }
    if(b.near)for(let i=.5;i<d;i+=.5)
      b.panel('linen',gold,s*(w*.5-.437),.017,i-d/2,.132,.132,1,0,-half,Math.PI/4)
  }
}

// Embroider the stepped perimeter of the installed shape 27 tiles.
// The dais stays flush with the aisle even during a crowded meeting.
function aisle(b){
  runner(b,823.5,1332,6,19)
  runner(b,823.5,1318.5,18,6)
  runner(b,823.5,1314,6,1)
  for(const y of [1315,1322])runner(b,823.5,y,10,1)
  b.origin(823.5,0,1321.5)
  for(const s of sides)for(const t of sides){
    for(const [v,w] of [[3,4],[4,2]]){
      const x=s*(w===4?7:4),z=-3+v*t
      b.panel('linen',bronze,x,.016,z-t*.119,w,.147,1,0,-half)
      b.panel('linen',gold,x,.018,z-t*.285,w,.033,1,0,-half)
    }
  }
  // Silver downward-pointing triangle in a gold sunburst.
  for(let i=0;i<32;i++){
    const a=i*half/8
    b.triangle('linen',i%2?gold:bronze,1.743*Math.sin(a),.017,2.871+1.743*Math.cos(a),.262,i%2?.372:.511,1,0,-half,Math.PI+a)
  }
  b.cylinder('linen',bronze,0,.016,2.871,3.508,.004,3.508)
  b.cylinder('linen',red,0,.018,2.871,3.317,.004,3.317)
  b.triangle('linen',gold,0,.022,2.207,2.489,2.155,1,0,-half,Math.PI)
  b.triangle('linen',silver,0,.024,2.273,2.191,1.896,1,0,-half,Math.PI)
  b.triangle('linen',wine,0,.026,2.514,1.368,1.184,1,0,-half,Math.PI)
}

// Brass lamps, lit or extinguished by usecode. Both arrangements
// keep one light source at the native object, even with five flames.
export function candelabrum(b,lit){
  b.shade(0,0,0,1.04,.743)
  b.candlestick('brass',bronze,0,0,0,1,1,1)
  for(const s of sides){
    b.block('brass',bronze,.207*s,.43,0,.495,.039,.037,s*.54)
    b.tower('brass',gold,.215*s,.489,0,.034,.126,.034)
  }
  for(let i=-2;i<=2;i++){
    const x=i*.208,h=.56-.026*(Math.abs(i)%2)
    b.tower('brass',gold,x,h,0,.178,.034,.178)
    b.tower('brass',bronze,x,h+.034,0,.117,.062,.117)
    b.cylinder('iron',0xf6dfb9,x,h+.156,0,.076,.194,.076)
    b.block('forged',iron,x,h+.254,0,.013,.054,.013)
    if(lit){
      b.fire('flame',0xff9925,x,h+.263,0,.666,.751+.054*Math.cos(i*5),.69)
      b.ball('flame',0xffedaf,x,h+.295,0,.056,.07,.056)
    }
  }
  if(lit)for(let i=0;i<4;i++)b.panel('aura',0xffffff,0,.827,0,1.569,1.257,1,0,0,i*half)
}

// Two separately placed shelves per bay. Leave the full width open
// at the original lifts of the key, potion, vessel and staff.
function shelves(b,{x,y,z}){
  b.origin(x,z*.5,y-2,half)
  b.box('wood',oak,0,.419,0,4.969,.158,.927)
  b.block('boards',walnut,0,-.056,-.45,4.942,1.041,.087)
  b.block('wood',walnut,0,.364,.464,4.958,.138,.057)
  b.block('brass',bronze,0,.406,.493,4.946,.017,.012)
  if(z===1){
    b.block('wood',walnut,0,-.066,0,4.732,.791,.803)
    b.box('wood',oak,0,-.437,0,4.948,.125,.927)
    for(let i=-2;i<=2;i++){
      const center=i*.889
      b.box('wood',oak,center,-.062,.41,.855,.664,.062)
      b.block('boards',walnut,center,-.062,.445,.776,.538,.021)
      b.block('brass',bronze,center,-.062,.461,.243,.243,.027,half/2)
      b.block('wood',walnut,center,-.062,.479,.194,.194,.023,half/2)
      if(b.near)b.rock('brass',gold,center,-.062,.488,.114,.137,.021)
    }
  }
  for(const s of sides){
    const u=s*2.384
    b.box('wood',walnut,u,-.068,.024,.166,.921,.824)
    b.tower('wood',oak,u,-.045,.405,.173,.914,.173)
    for(const t of sides)b.tower('brass',gold,u,-.043+t*.342,.419,.193,.063,.2)
    if(b.near)b.block('wood',oak,u-.264*s,.162,-.241,.742,.109,.094,s*.563)
  }
}

function staff(b){
  b.cylinder('wood',walnut,-.181,.132,0,.078,3.324,.078,.5*Math.PI+.039)
  for(const x of [-1.736,.457,.513,1.283,1.429])
    b.tower('brass',gold,x,.14+x*.039,0,.118,.061,.118,half+.039)
  b.tower('brass',bronze,1.529,.2,0,.134,.176,.134,half)
  b.cylinder('brass',gold,1.755,.2,0,.401,.099,.401,0,half)
  for(const s of sides){
    b.cylinder('polished',wine,1.755,.2,s*.051,.352,.023,.352,0,half)
    b.triangle('polished',silver,1.822,.2,s*.067,.274,.238,1,s*half,0,s<0?Math.PI:0)
  }
  b.tower('brass',bronze,-1.824,.066,0,.132,.127,.132,half)
}

// The study mirror pivots back slightly between two brass trunnions.
let bezel,backing
function lookingGlass(b,mirrors){
  const pitch=-.107
  const rim=b.primitive(bezel??=new TorusGeometry(.466,.034,8,64))
  const plate=b.primitive(backing??=new CylinderGeometry(.5,.5,1,64))
  b.shade(0,0,0,2.619,1.471)
  b.box('wood',walnut,0,.093,0,1.979,.186,.745)
  b.box('wood',oak,0,.196,0,1.892,.085,.656)
  for(const s of sides){
    b.tower('wood',walnut,s*.889,.833,0,.122,1.215,.13)
    b.cylinder('brass',bronze,s*.806,1.298,0,.094,.206,.094,half)
    b.ball('brass',gold,s*.887,1.472,0,.135,.142,.135)
    for(const y of [.262,.441,1.203,1.373])b.tower('brass',bronze,s*.89,y,0,.16,.053,.16)
  }
  rim('wood',walnut,0,1.318,0,1.624,2.298,2.5,0,pitch)
  rim('brass',gold,0,1.318,.062,1.53,2.16,1.26,0,pitch)
  plate('polished',0x546472,0,1.318,.015,1.53,.067,2.16,0,half+pitch)
  mirrors.push({center:b.point(0,1.318,.054),pitch,width:1.44,height:2.02,oval:true})
  if(b.near)for(let i=0;i<24;i++){
    const a=i*half/6
    b.rock('brass',bronze,.714*Math.sin(a),1.318+Math.cos(pitch)*Math.cos(a),.104+Math.sin(pitch)*Math.cos(a),.044,.054,.026)
  }
}

function writingTable(b){
  b.shade(0,0,0,4.1,3.971)
  b.tower('wood',walnut,0,.858,0,3.137,.184,3.137,0,0,half/4)
  b.tower('brass',bronze,0,.941,0,3.166,.043,3.166,0,0,half/4)
  b.tower('wood',oak,0,.974,0,3.123,.052,3.123,0,0,half/4)
  for(const s of sides)for(const t of sides){
    const x=s*.837,z=t*.837
    b.tower('wood',walnut,x,.416,z,.232,.697,.232)
    b.tower('wood',oak,x,.717,z,.321,.172,.321)
    b.tower('wood',oak,x,.069,z,.363,.138,.363)
    for(const y of [.164,.613])b.tower('brass',bronze,x,y,z,.283,.056,.283)
  }
  if(b.near)for(let i=0;i<8;i++){
    const a=i*half/2
    b.tower('brass',gold,1.457*Math.sin(a),.874,1.457*Math.cos(a),.097,.041,.097,0,half,a)
  }
}

// Table 964 comes in matching halves. Join the stone slab and the
// marquetry across the seam without moving the food or candlesticks.
function table(b,w,d,end=0){
  const u=w/2,v=d/2
  b.shade(0,0,0,w+1.328,d+1.216)
  b.box('wood',walnut,0,.869,0,w-.111,.151,d-.112)
  b.block(end?'terfinStone':'boards',end?0x64616a:oak,0,.949,0,w-.327,.096,d)
  if(!end&&w===3){
    for(const s of sides){
      b.panel('linen',red,s*.607,.998,0,1.164,2.358,1,0,-half)
      b.panel('linen',bronze,0,.999,s*1.16,2.327,.031,1,0,-half)
    }
  }else if(!end&&b.near){
    for(let i=0;i<12;i++)for(let j=i%2;j<6;j+=2)
      b.panel('wood',walnut,(i-5.5)*.368,.999,(j-2.5)*.395,.368,.395,1,0,-half)
  }
  for(const s of sides){
    b.block('wood',walnut,s*(u-.1),.944,0,.2,.108,d)
    b.block('brass',bronze,s*(u-.221),.997,0,.04,.008,d)
    b.block('wood',oak,s*(u-.188),.733,0,.092,.176,d-.279)
    if(!end||end===s){
      b.block('wood',walnut,0,.957,s*(v-.1),w-.398,.082,.2)
      b.block('brass',bronze,0,.997,s*(v-.221),w-.427,.008,.04)
    }
    for(const t of sides){
      const x=s*(u-.233),z=t*(v-.231)
      b.tower('wood',walnut,x,.382,z,.301,.742,.301)
      b.box('wood',oak,x,.726,z,.372,.206,.372)
      b.tower('wood',oak,x,.068,z,.418,.136,.418)
      if(b.near)for(const h of [.165,.593])b.tower('brass',bronze,x,h,z,.332,.061,.332)
    }
  }
}

export function fellowshipProp(b,o,lights,mirrors){
  const {shape:s,frame:f,x,y,z}=o
  if(x<800||x>847||y<1312||y>1343)return false
  if(z===5&&(s===156||s===908)){
    // The ordinary roof planner still draws all of these roof tiles.
    if(s===156&&x===823&&y===1319&&f===17){
      aisle(b)
      tracery(b)
      for(const t of sides)corona(b,lights,823.5+3*t,1317.5,true)
    }else if(x===823&&[1323,1331,1339].includes(y))corona(b,lights,823.5,y-.5,true)
    else if(x===823&&y===1315)corona(b,lights,823.5,1314.5)
    else if(x===839&&(y===1327||y===1339)){
      if(y===1327)runner(b,839.5,1333.5,10,14,true)
      corona(b,lights,840,y+.5)
    }else if(x===807&&(y===1331||y===1339)){
      if(y===1331)runner(b,807.5,1333.5,10,14,true)
      corona(b,lights,807,y-1)
    }else return false
  }else if((s===338||s===336)&&(z===0&&f===4&&y===1314&&(x===817||x===831)||
    z===2&&f===3&&x===807&&y===1333))candelabrum(b,s===338)
  else if(s===858&&f===1&&x===833&&(y===1329||y===1341)&&(z===1||z===3))shelves(b,o)
  else if(s===885&&!f&&x===833&&y===1340&&z===4)staff(b)
  else if(z!==0)return false
  else if(s===678&&f===2&&y===1335&&(x===814||x===833)&&!o.solid)galleryCurtain(b,o)
  else if(s===873&&(f===4&&[817,819,828,830].includes(x)&&[1324,1327,1330].includes(y)||
    (y===1331||y===1335)&&(x===803&&f===5||x===811&&f===7)||x===840&&y===1337&&f===6))seat(b,o)
  else if(s===913&&(f===2||f===3)||s===920&&(f===2||f===3))pillar(b)
  else if(s===849&&f===1&&y===1312&&(x===819||x===831))hanging(b,0,1.28,.641,3.531,1.96)
  else if(s===293&&f===1&&(x===800&&(y===1328||y===1341)||x===815&&(y===1329||y===1341)))
    hanging(b,0,1.28,-.631,3.531,1.96,Math.PI)
  else if(s===697&&f===2&&x===824&&y===1318)lectern(b,824,1317.5)
  else if(s===724&&f===0&&x===813&&y===1319)icon(b)
  else if(s===964&&x===809&&(f===1&&y===1333||!f&&y===1338))table(b,5,5,f?-1:1)
  else if(s===848&&(f===0||f===1)&&x===837&&y===1325)lookingGlass(b,mirrors)
  else if(s===633&&f===4&&x===844&&y===1330)writingTable(b)
  else if(s===633&&!f&&y===1340&&(x===818||x===830)||
    s===890&&!f&&x===844&&y===1341)table(b,o.w,o.d)
  else return false
  return true
}
