// In the map a 4 x 4 slab at lift four, eight lengths of fence and
// three sections of wall make one colossal east-facing throne. Keep
// the seat climbable and the width and height of its two steps intact.
import {RingGeometry,LatheGeometry,Vector2} from './lib/three.module.min.js'

const {sin,cos,PI}=Math,half=PI/2,sides=[-1,1]
const basalt=0x36333b,black=0x211d29,grey=0x585363,cold=0x786f75,iron=0x312938
const oxblood=0x680f19,red=0xb63228,lapis=0x1d233d,gold=0xe6ad54,brass=0xb78037
const copper=0x92502d,rust=0x5c3020,silver=0xd4cade,amber=0xffcc72
const rings=new Map()
function ring(b,x,y,z,r,width,tint){
  const inner=1-width
  if(!rings.has(inner))rings.set(inner,new RingGeometry(inner,1,36))
  b.primitive(rings.get(inner))('brass',tint,x,y,z,r,r,1)
}

function edge(b,mat,tint,x1,y1,x2,y2,z,h,d){
  const x=x2-x1,y=y2-y1
  b.block(mat,tint,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x,y),h,d,Math.atan2(y,x))
}

// A cut silver pendant in the same inverted setting used by the Fellowship.
// This relief is confined to the backboard. It casts no light of its own.
function seal(b,y,z,r){
  b.cylinder('polished',black,0,y,z,r*1.98,r*.12,r*1.98,0,half)
  ring(b,0,y,z+r*.062,r,.051,brass)
  ring(b,0,y,z+r*.064,r*.88,.021,gold)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.panel('brass',gold,r*.924*sin(a),y+r*.924*cos(a),z+r*.068,r*.062,r*.062,1,PI/4-a)
  }
  for(const [size,h,c] of [[1.4,.081,copper],[1.28,.091,amber],[1.2,.101,oxblood],[.98,.111,silver]]){
    b.triangle('brass',c,0,y+r*size*.289,z+h*r,size*r,size*r*.866,1,PI)
  }
  b.triangle('polished',0x9d91a8,0,y+.283*r,z+.115*r,r*.478,r*.403,1,PI)
  for(const s of sides)
    b.triangle('polished',s>0?0x837b96:0xe4ddd4,s*.242*r,y-.147*r,z+.117*r,r*.47,r*.412,1,s*PI/3)
}

function seat(b){
  procession(b)
  b.origin(2616.5,0,2791.5,half)
  b.shade(0,1,-.06,6.99,6.11)
  // The fascia and armature replace the visible underside of the slab.
  b.beam('terfinStone',black,0,2.197,0,3.996,.406,3.996)
  b.block('forged',brass,0,2.308,0,4.02,.041,4.02)
  b.beam('linen',oxblood,0,2.41,.015,3.996,.174,3.964)
  for(let i=-8;i<=8;i++){
    b.tower('brass',gold,i*.22,2.17,2,.061,.039,.061,0,half)
    if(i%2===0)b.block('brass',brass,i*.22,2.17,2,.109,.109,.017,PI/4)
  }
  for(const s of sides){
    for(const h of [2.04,2.294])
      b.block('brass',brass,0,h,s*2.007,3.986,.031,.047)
    // Carved supports below the seat stop inside the side fences.
    b.block('stone',basalt,s*1.89,1.509,0,.215,1.011,3.916)
    edge(b,'forged',brass,s*1.79,1.33,s*1.031,2.07,1.816,.123,.189)
    edge(b,'forged',black,s*1.799,1.471,s*1.206,2.047,1.819,.106,.163)
  }
}

function back(b){
  b.origin(2614,0,2791.5,half)
  b.box('stone',basalt,0,2.54,0,3.997,3.07,.926)
  b.beam('forged',copper,0,3.322,.473,3.96,1.675,.103)
  b.beam('linen',oxblood,0,3.317,.523,3.819,1.597,.115)
  for(const s of sides){
    for(let i=0;i<6;i++){
      const x=s*(.253+i*.301),h=4.267+.711*(1-i/5)
      b.box('forged',iron,x,(h+3.614)/2,0,.309,h-3.614,.921)
      b.block('brass',i%2?brass:copper,x,h,.019,.308,.051,.984)
      b.block('brass',brass,x,h-.148,.487,.086,.091,.039,PI/4)
    }
    // The weathered gold edging follows the pointed backrest.
    for(const sign of sides){
      edge(b,'brass',gold,0,5.036,s*1.84,4.139,.498*sign,.073,.082)
      edge(b,'brass',brass,0,4.867,s*1.41,4.177,.499*sign,.03,.047)
    }
    for(let i=0;i<6;i++){
      const y=2.59+i*.276
      b.block('brass',copper,s*1.841,y,.593,.173,.173,.029,PI/4)
      b.tower('brass',gold,s*1.841,y,.607,.073,.051,.073,0,half)
    }
    for(let i=0;i<9;i++){
      const a=(i-4)*.28
      b.triangle('brass',i%2?brass:gold,s*.676*cos(a),3.759+.676*sin(a),.59,
        .143,i===4?1.051:i%2?.634:.411,1,a-s*half)
    }
  }
  b.box('forged',brass,0,4.114,.48,3.98,.092,.261)
  b.box('forged',iron,0,4.483,0,.272,1.194,.922)
  b.block('brass',gold,0,4.94,.547,.247,.247,.048,PI/4)
  seal(b,3.737,.648,.846)
  for(const s of sides){
    b.block('brass',brass,0,1.183,s*.482,3.98,.177,.062)
    b.block('brass',copper,0,2.225,s*.482,3.96,.089,.068)
  }
  b.block('brass',brass,0,4.017,-.471,3.983,.052,.081)
  for(let i=-5;i<=5;i++){
    b.block('forged',iron,i*.327,2.581,-.468,.125,2.686,.091)
    b.block('brass',brass,i*.327,3.692,-.526,.127,.127,.045,PI/4)
  }
}

function standard(b,x,z,top){
  const h=top-1
  b.box('terfinStone',basalt,x,1+h*.5,z,.823,h,.847)
  for(const d of sides){
    b.block('polished',lapis,x+d*.399,1+h*.5,z,.059,h-.13,.548)
    b.block('forged',copper,x+d*.282,1+h*.5,z+.42,.047,h-.182,.058)
    b.block('brass',brass,x+d*.386,1+h*.5,z+d*.414,.072,h-.168,.076)
  }
  for(const [y,w,r,c] of [[1.09,.955,.173,black],[1.222,.893,.107,copper],
    [top-.203,.865,.117,copper],[top-.079,.949,.145,black]]){
    b.box('terfinStone',c,x,y,z,w,r,w)
    b.block('brass',gold,x,y,z,w+.012,.021,w+.012)
  }
  b.tower('brass',copper,x,top+.038,z,.647,.111,.651)
  b.spire('brass',brass,x,top+.173,z,.602,.199,.606)
  b.spire('polished',iron,x,top+.437,z,.342,.538,.345)
  b.spire('brass',gold,x,top+.668,z,.097,.194,.098)
}

function arms(b,lights){
  b.origin(2616.5,0,2791.5,half)
  for(const s of sides){
    const x=s*2.5
    standard(b,x,-2.491,4.43)
    standard(b,x,1.498,2.924)
    b.box('stone',basalt,x,1.97,-.472,.693,1.944,3.984)
    for(const [h,t,w,c] of [[1.116,.222,.835,black],[1.278,.11,.762,copper],
      [2.485,.079,.755,copper],[2.65,.171,.834,iron],[2.842,.182,.893,brass],
      [2.965,.107,.816,black]])b.box('terfinStone',c,x,h,-.45,w,t,3.198)
    for(let i=0;i<5;i++){
      const z=-1.676+i*.596
      b.tower('terfinStone',grey,x,1.867,z,.781,1.169,.479)
      b.block('brass',brass,x+s*.401,1.877,z,.036,.539,.539,0,PI/4)
      b.block('polished',black,x+s*.431,1.877,z,.034,.422,.422,0,PI/4)
      b.block('brass',gold,x+s*.453,1.877,z,.026,.169,.169,0,PI/4)
    }
    b.beam('forged',copper,x,1.926,1.916,.645,.645,.105,PI/4)
    b.beam('polished',iron,x,1.926,1.969,.541,.541,.082,PI/4)
    b.block('flame',0xef5024,x,1.926,2.011,.249,.249,.029,PI/4)
    b.panel('aura',0xffb570,x,1.917,2.053,1.24,1.24)
    // One small recess in each arm lights the inlay, using the
    // existing scene's capped pool of lamps.
    lights.push(b.point(x-s*.488,2.161,2.617))
  }
}

function dais(b,o){
  const {x,y,z}=o,size=z?12:16
  b.origin(x-1.5,z*.5,y-1.5)
  b.block('masonry',grey,0,.201,0,4,.402,4)
  b.block('terfinStone',cold,0,.448,0,3.996,.092,3.996)
  for(const dx of [-1,1])for(const dy of [-1,1]){
    const grout=(x+y+dx*dy)&1
    b.block('terfinStone',grout?0x625c60:0x4e4d5a,dx,.49,dy,1.984,.018,1.984)
  }
  const a=x-2617,d=y-2793
  for(const [edge,angle] of [[a,half],[d,0]]){
    if(Math.abs(edge)!==size*.5-2)continue
    const sign=Math.sign(edge)
    b.origin(x-1.5,z*.5,y-1.5,angle+(sign<0?PI:0))
    b.block('forged',black,0,.081,1.985,4,.178,.072)
    b.block('brass',brass,0,.146,2.023,4,.036,.022)
    b.block('brass',brass,0,.393,2.003,4,.028,.024)
    b.block('terfinStone',basalt,0,.448,1.976,4,.093,.126)
    for(const h of [1.683,1.88])b.panel('brass',brass,0,.501,h,4,.034,1,0,-half)
    for(let i=-3;i<=3;i++){
      b.panel('brass',i%2?copper:gold,i*.5,.503,1.782,.111,.111,1,0,-half,PI/4)
      b.block('brass',brass,i*.5,.273,2,.086,.086,.022,PI/4)
    }
  }
}

// The dais has two actual half-height risers. The borders and cloth
// return over those exact edges, leaving the native signpost clear.
function procession(b){
  b.origin(2616.5,0,2791.5,half)
  for(const [z,h,len] of [[3.454,1.012,3.17],[6.04,.512,2],[10.21,.018,6.42]]){
    b.panel('linen',oxblood,0,h,z,3.726,len,1,0,-half)
    b.panel('tapestry',0xda615d,0,h+.002,z,3.48,len,1,0,-half)
    for(const s of sides){
      b.panel('linen',black,s*1.586,h+.004,z,.208,len,1,0,-half)
      for(const t of sides)b.panel('linen',gold,s*1.586+t*.102,h+.006,z,.027,len,1,0,-half)
      for(let i=.22;i<len;i+=.412){
        b.panel('linen',gold,s*1.586,h+.007,z-len/2+i,.089,.089,1,0,-half,PI/4)
      }
    }
    if(z>=7)continue
    b.panel('linen',oxblood,0,h-.253,z+len/2+.006,3.721,.507)
    for(const s of sides){
      b.panel('linen',black,s*1.586,h-.253,z+len/2+.009,.209,.507)
      for(const t of sides)b.panel('linen',gold,s*1.586+t*.102,h-.253,z+len/2+.012,.027,.507)
    }
  }
  for(let i=-22;i<=22;i++)b.panel('linen',i%2?brass:gold,i*.081,.021,13.489,.054,.148,1,0,-half)
  for(const [h,z] of [[1.016,3.436],[.022,10.448]]){
    for(let i=0;i<16;i++){
      const a=i*PI/8
      b.triangle('linen',i%2?brass:gold,0,h,z,.29,i%2?.744:1.039,1,0,-half,a)
      b.triangle('linen',i%2?black:oxblood,0,h+.001,z,.191,i%2?.656:.853,1,0,-half,a)
    }
    b.cylinder('linen',black,0,h+.002,z,1.064,.003,1.064)
    b.triangle('linen',amber,0,h+.006,z+.194,.764,.663,1,0,-half,PI)
    b.triangle('linen',silver,0,h+.007,z+.149,.572,.498,1,0,-half,PI)
  }
}

let censer
function torch(b,o){
  b.origin(o.x,1,o.y)
  // Their four corner flames are on the lower tier yet have the
  // same lift as the inner four. Extend their removable stem by a
  // single lift, without building an obstruction on an empty tile.
  const corner=o.x===2609||o.x===2623
  b.shade(0,corner?-.5:0,0,1.464,1.462)
  if(corner){
    b.tower('terfinStone',basalt,0,-.253,0,.791,.514,.791)
    b.tower('forged',copper,0,-.424,0,.882,.128,.882)
    b.tower('brass',brass,0,-.098,0,.813,.059,.813)
  }
  if(!censer)censer=new LatheGeometry([[0,0],[.304,0],[.334,.053],[.334,.098],[.272,.124],
    [.204,.139],[.14,.214],[.143,.277],[.112,.306],[.101,.433],[.212,.561],[.19,.612],
    [.112,.663],[.145,.703],[.32,.76],[.315,.811],[.256,.841],[.16,.853],[0,.831]]
    .map(([x,y])=>new Vector2(x,y)),12)
  b.primitive(censer)('forged',0x875232,0,0,0,1,1,1)
  for(const [r,h] of [[.687,.062],[.304,.258],[.407,.567],[.664,.781]])
    b.cylinder('brass',gold,0,h,0,r,.03,r)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    b.spire('brass',brass,.298*sin(a),.867,.298*cos(a),.082,.196,.082)
    b.rock('polished',i%2?iron:0x502318,.116*sin(a),.857,.116*cos(a),.189,.115,.184)
    if(b.near&&i%2===0)b.fire('flame',0xf55b1c,.138*sin(a),.869,.138*cos(a),1.73,1.36,1.73,0,.264,a)
  }
  b.fire('flame',0xffb320,0,.864,0,3.681,2.359,3.681)
  b.fire('flame',0xffff9d,0,.879,0,3.98,1.261,3.98)
  for(const s of sides){
    b.panel('aura',amber,0,1.1,s*.185,1.58,1.621,1,0,0,s===1?0:PI)
    b.panel('aura',amber,s*.185,1.1,0,1.58,1.626,1,0,0,s*half)
  }
}

// The native paired pillars rise between the five drapes. Keep both
// halves independent so the streamed upper level can be culled.
function pillar(b,o,lights){
  const upper=o.z===5,first=o.y===2783
  b.origin(2601.5,o.z*.5,o.y-.5,half)
  for(const [y,w,h,c] of [[.076,1.981,.158,basalt],[.23,1.82,.177,cold],
    [2.217,1.791,.176,basalt],[2.405,1.978,.196,black]]){
    b.box('terfinStone',c,0,y,0,w,h,w)
    b.block('brass',brass,0,y+.022,0,w+.026,.034,w+.026)
  }
  b.cylinder('terfinStone',grey,0,1.26,0,1.492,1.991,1.492)
  for(const s of sides){
    b.cylinder('brass',brass,0,1.25+s*.897,0,1.614,.133,1.614)
    b.cylinder('brass',gold,0,1.25+s*.831,0,1.633,.028,1.633)
  }
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.block('terfinStone',basalt,.721*sin(a),1.251,.721*cos(a),.221,1.664,.114,0,0,a)
    b.block('brass',brass,.777*sin(a),1.251,.777*cos(a),.034,1.229,.029,0,0,a)
    for(const s of sides)b.block('brass',brass,.789*sin(a),1.251+s*.548,.789*cos(a),.134,.134,.038,PI/4,0,a)
  }
  if(upper){
    for(const s of sides)edge(b,'stone',basalt,0,1.103,s*1.82,2.498,0,.249,.456)
    b.block('wood',black,0,2.293,0,6,.412,.647)
    b.block('brass',brass,0,2.146,.324,6,.044,.044)
  }else if(first){
    // This votive is fixed to the pier, facing the first stains.
    b.block('forged',iron,.886,1.309,0,.317,.163,.19)
    b.tower('brass',brass,1.061,1.363,0,.394,.093,.394)
    b.cylinder('linen',red,1.061,1.494,0,.139,.222,.139)
    b.fire('flame',0xffba43,1.061,1.594,0,1.383,1.38,1.383)
    b.panel('aura',amber,1.112,1.693,.068,1.421,1.45)
    lights.push(b.point(1.495,1.649,.648))
  }
}

function threshold(b){
  b.origin(2615.5,0,2776)
  for(const s of sides){
    const x=s*4.552
    b.shade(x,0,.406,1.516,1.273)
    b.box('stone',basalt,x,2.651,.571,.904,5.31,.452)
    for(const [h,w,l] of [[.194,1.097,.394],[.515,.978,.271],[2.391,.981,.221],
      [2.722,1.076,.402],[4.952,.948,.198],[5.256,1.117,.396]]){
      b.box('terfinStone',black,x,h,.638,w,l,.613)
      b.block('brass',brass,x,h,.647,w,.051,.654)
    }
    for(const t of sides)b.block('brass',brass,x+t*.32,1.458,.802,.023,1.613,.027)
    b.block('forged',iron,x,1.581,.807,.42,.42,.079,PI/4)
    b.block('brass',brass,x,1.581,.85,.34,.34,.031,PI/4)
    b.block('flame',0xc5471f,x,1.581,.877,.174,.174,.031,PI/4)
    b.panel('aura',amber,x,1.581,.954,1.092,1.184)
    edge(b,'stone',basalt,x,2.862,s*2.813,4.69,.666,.346,.392)
    edge(b,'brass',brass,x,2.862,s*2.813,4.69,.887,.064,.041)
    b.panel('linen',red,s*2.062,3.924,.52,.867,1.746)
    b.triangle('linen',red,s*2.062,3.052,.52,.867,.364,1,PI)
    b.triangle('linen',gold,s*2.062,3.978,.534,.508,.442,1,PI)
    b.triangle('linen',silver,s*2.062,3.933,.543,.378,.329,1,PI)
  }
  b.block('stone',basalt,0,2.799,.57,8.178,.49,.413)
  b.block('stone',basalt,0,4.82,.611,8.276,.274,.376)
  for(const h of [2.63,2.951,4.746])b.block('brass',brass,0,h,.791,8.017,.058,.048)
  b.beam('forged',black,0,3.896,.532,1.889,1.889,.279,PI/4)
  seal(b,3.837,.667,.829)
  for(const s of sides)for(let i=0;i<7;i++)b.panel('brass',brass,s*(.76+i*.487),2.807,.791,.124,.124,1,PI/4)
}

// A shallow bronze canopy fixed to the underside of the original
// vaulted roof. Its twelve ribs line up with the facets of the rim.
function canopy(b){
  b.origin(2616.5,0,2791.5,half)
  for(const [h,r,w,m,c] of [[5.371,9.42,.269,'terfinStone',black],
    [5.334,9.443,.047,'brass',copper],[5.262,9.486,.036,'brass',gold],
    [5.213,9.296,.061,'forged',iron],[5.188,9.138,.038,'brass',brass],
    [5.183,8.851,.064,'linen',oxblood]])b.cylinder(m,c,0,h,0,r,w,r)
  for(let i=0;i<12;i++){
    const a=i*PI/6,u=sin(a),v=cos(a)
    b.block('brass',brass,2.202*u,5.128,2.202*v,.062,.057,4.39,0,0,a)
    b.tower('forged',iron,4.638*u,5.294,4.638*v,.31,.436,.31)
    b.tower('brass',gold,4.638*u,5.123,4.638*v,.321,.048,.321)
    b.spire('brass',brass,4.638*u,4.982,4.638*v,.231,.246,.231,PI)
    const q=a+PI/12,x=sin(q),z=cos(q)
    b.block('forged',iron,4.492*x,5.09,4.492*z,2.33,.217,.142,0,0,q)
    for(const s of sides){
      b.block('brass',brass,4.492*x,5.09+.089*s,4.492*z,2.32,.027,.164,0,0,q)
    }
    b.block('brass',gold,4.568*x,5.09,4.568*z,.136,.136,.021,PI/4,0,q)
    if(b.near)for(let j=-3;j<=3;j++){
      const offset=j*.294
      if(j)b.panel('brass',brass,4.567*x+offset*z,5.09,4.567*z-offset*x,.054,.054,1,PI/4,0,q)
    }
  }
  b.cylinder('brass',brass,0,5.098,0,2.432,.033,2.432)
  b.cylinder('polished',black,0,5.073,0,2.264,.033,2.264)
  b.triangle('brass',gold,0,5.05,-.465,1.677,1.452,1,0,half)
  b.triangle('polished',silver,0,5.04,-.374,1.342,1.163,1,0,half)
}

// The one loose piece of wood really is the only dry step over the
// water. Keep all straps and nails with it if somebody picks it up.
function plank(b){
  b.origin(2595.5,0,2777)
  b.box('wood',0x72452e,0,.214,0,3.946,.385,.816)
  for(let i=-1;i<=1;i++){
    b.box('wood',i===0?0xb07c51:0x925c38,0,.441,i*.297,3.987,.107,.287)
    if(b.near)for(let j=0;j<3;j++)b.triangle('wood',0x4c2515,1.997*(j===2?1:-1),.497,
      i*.305+j*.038-.041,.029,.302+.185*cos(i-j),1,0,-half,j===2?half:-half)
  }
  for(const s of sides){
    const x=1.551*s
    b.block('forged',rust,x,.271,0,.157,.469,.926)
    for(const t of sides){
      b.block('forged',iron,x+.072*t,.269,0,.023,.479,.931)
      b.tower('forged',cold,x,.509,t*.321,.083,.024,.083)
      b.tower('forged',iron,x,.403,t*.464,.068,.022,.068,0,half)
    }
    b.shade(x,0,0,.889,1.143)
  }
}

// Continue only the five existing blood marks. The drape already has
// its own trail that bends underneath the cloth and swings in the draft.
function trace(b,o){
  const angle=(o.x===2591||o.x===2589)?-.504:0
  b.origin(o.x,.008,o.y,angle)
  const rand=i=>cos(i*8.889+o.frame*3.178)
  for(let i=0;i<4;i++){
    const r=i?.143+.099*rand(i):.745
    b.puddle('polished',i%2?0x771810:0x47080c,i?.271*rand(i+4):0,.003+i*.001,
      i?.251*rand(i+2):0,r*1.27,r*.756,1,0,-half,rand(i)-.43)
  }
  if(!b.near)return
  for(let i=0;i<11;i++){
    const diameter=.069+.037*rand(i)
    b.puddle('polished',i%2?0x801711:0x5a0f0f,.475*rand(i+7)-i*.051,.009+i*.0005,
      .472*rand(i+6),diameter*1.463,diameter,1,0,-half,rand(i))
  }
  // Irregular smears in the direction of travel, without painting a
  // line across the river or into the adjoining room.
  for(let i=0;i<4;i++){
    b.puddle('polished',0x641211,-.357+rand(i+3)*.193,.019+i*.001,
      .147-.077*i,.834+.264*rand(i),.045+.023*rand(i+4),1,0,-half,.074*rand(i))
  }
}

function switchSurround(b,o,lights){
  b.origin(o.x,0,o.y,half)
  const open=!!(o.frame&1)
  // This escutcheon surrounds the native handle drawn by abyssProp.
  // A relief above the handle echoes the two shutters. Each side sinks
  // to a horizontal sill on the same frame as the lever is thrown.
  b.block('stone',basalt,0,1.199,.324,2.421,2.263,.131)
  for(const s of sides){
    const x=s*1.172
    b.block('forged',iron,x,1.219,.44,.211,2.352,.311)
    for(const y of [.22,.434,1.978,2.257]){
      b.box('forged',copper,x,y,.451,.279,.105,.338)
      b.block('brass',brass,x,y,.482,.291,.039,.316)
    }
    b.block('brass',brass,x,1.163,.596,.051,1.528,.027)
    b.box('forged',iron,x,1.482,.693,.231,.084,.335)
    b.spire('brass',brass,x,1.581,.851,.389,.161,.389,PI)
    b.fire('flame',0xff8420,x,1.631,.845,1.891,1.779,1.891)
    b.fire('flame',0xffd86b,x,1.645,.895,1.126,1.018,1.126)
    b.panel('aura',amber,x,1.755,.975,1.51,1.39)
    for(const t of sides)
      edge(b,'brass',brass,s*.455,.763+t*.243,s*.862,.763+t*.55,.498,.031,.03)
  }
  for(const y of [.188,1.328,2.306]){
    b.block('forged',iron,0,y,.42,2.164,.093,.24)
    b.block('brass',brass,0,y,.551,2.163,.038,.021)
  }
  for(const s of sides){
    const x=.463*s
    b.block('forged',iron,x,1.8,.491,.853,.76,.08)
    for(const t of sides){
      b.block('brass',copper,x+.403*t,1.802,.554,.049,.76,.059)
      b.block('brass',brass,x,1.808+t*.354,.56,.816,.026,.049)
    }
    if(open){
      b.block('brass',brass,x,1.502,.567,.756,.06,.045)
      b.block('flame',0x289c93,x,1.568,.557,.621,.021,.018)
      continue
    }
    for(let i=0;i<4;i++)b.block('forged',grey,x,1.557+i*.163,.546,.72,.145,.051)
    b.block('brass',brass,x,1.832,.57,.227,.227,.046,PI/4)
    b.tower('polished',iron,x,1.831,.594,.209,.036,.209,0,half)
    b.block('flame',0xb83714,x,1.831,.619,.154,.044,.018)
  }
  lights.push(b.point(.617,1.887,1.059))
}

export function guardianHallProp(b,o,lights){
  const {x,y,z,shape:s,frame:f}=o
  if(o.actor||x<2576||x>2634||y<2768||y>2807)return false
  if(s===1014&&z===4&&x===2618&&y===2793&&f===4)seat(b)
  else if(s===1014&&(z===0||z===1)&&x>=2611&&x<=2623&&y>=2787&&y<=2799&&
    !((x-2611-2*z)%4)&&!((y-2787-2*z)%4))dais(b,o)
  else if(s===871&&z===3&&x===2614&&y===2793&&f===0)back(b)
  else if((y===2789||y===2794)&&
      (s===879&&z===4&&x===2614||
       s===420&&f===3&&x===2614&&y===2794&&z===2||
       s===378&&f===3&&(x===2616||x===2618)&&(z===2||z===4))){
    if(x===2616&&y===2789&&z===2)arms(b,lights)
  }
  else if(s===338&&z===2&&f===10&&(
    (x===2609||x===2623)&&(y===2785||y===2799)||
    (x===2612||x===2620)&&(y===2787||y===2796)))torch(b,o)
  else if(s===687&&(z===0||z===5)&&x===2602&&[2783,2789,2795,2801].includes(y))pillar(b,o,lights)
  else if(s===357&&x===2611&&y===2776&&z===0){
    threshold(b)
    return false
  }
  else if(s===984&&z===0&&f===4&&x===2597&&y===2777)plank(b)
  else if(s===912&&z===0&&f>=16&&f<=19&&(
    y===2780&&(x===2601||x===2602)||y===2775&&(x===2586||x===2589)||x===2591&&y===2776))trace(b,o)
  else if(s===788&&x===2577&&y===2776&&z===1&&(f===2||f===3)){
    switchSurround(b,o,lights)
    return false
  }
  else if(s===962&&x===2619&&y===2791&&z===11){
    canopy(b)
    return false
  }
  else return false
  return true
}
